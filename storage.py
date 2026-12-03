import json
import re
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from math import floor
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEMO_DATE = date(2026, 12, 1)
BASE_RELEASE = 'MIS-0700-v1'
SCHEMA_VERSION = 1
CONDITIONS = {'normal', 'disrupted', 'mismatch'}
REASONS = {'disrupted', 'mismatch', 'verify'}
FEEDBACK_CASES = {'morning', 'unknown', 'bounds', 'publish', 'offline'}
MAX_SAFE_INT = 9_007_199_254_740_991
STOPS = {'front': 'Dormitory B Front Gate', 'back': 'Dormitory B Back Gate'}


class Problem(Exception):
    def __init__(self, code, status=422, field=None):
        super().__init__(code)
        self.code = code
        self.status = status
        self.field = field


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')


@contextmanager
def connection(path, write=False):
    conn = sqlite3.connect(path, isolation_level=None, timeout=5)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute('PRAGMA foreign_keys = ON')
        conn.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def initialize(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with connection(path, write=True) as conn:
        version = conn.execute('PRAGMA user_version').fetchone()[0]
        if version == SCHEMA_VERSION:
            return
        if version != 0 or conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' LIMIT 1").fetchone():
            raise RuntimeError('Unsupported or unrecognized database schema')
        # executescript manages the initial transaction for the pair of SQL files.
        statements = [file.read_text(encoding='utf-8') for file in (ROOT / 'schema.sql', ROOT / 'seed.sql')]
        conn.executescript('BEGIN IMMEDIATE;\n' + '\n'.join(statements) + '\nCOMMIT;')


def checked_role(actual, expected):
    if actual != expected:
        raise Problem('permission', 403)


def observation_id(number):
    return 'O' + str(number) if number <= 6 else f'OBS-{number:03}'


def observation_json(row):
    return {'id': observation_id(row['id']), 'route': row['route_id'], 'gate': row['gate_id'],
            'date': row['observed_on'], 'time': row['departure'], 'attempts': row['attempts'],
            'left': row['left_behind'], 'direction': row['direction'], 'dayType': row['day_type'],
            'service': row['service'], 'status': 'accepted'}


def active_code(conn):
    return conn.execute('SELECT release_code FROM active_release WHERE singleton = 1').fetchone()[0]


def get_release(conn, code):
    release = conn.execute('SELECT * FROM data_releases WHERE code = ?', (code,)).fetchone()
    if release is None:
        raise Problem('missingRelease', 409)
    trips = [{"id": row['route_id'], "mode": row['mode'], "gate": row['gate_id'],
              "fare": row['fare'], "walk": row['walk_minutes'],
              "duration": [row['earliest_minutes'], row['latest_minutes']],
              "schedule": [row['schedule_start'], row['schedule_end']] if row['schedule_start'] else None}
             for row in conn.execute('''
                 SELECT rr.*, r.mode, r.gate_id FROM release_routes AS rr
                 JOIN routes AS r ON r.id = rr.route_id WHERE rr.release_code = ? ORDER BY rr.route_id
             ''', (code,))]
    rows = [observation_json(row) for row in conn.execute('''
        SELECT o.*, w.route_id, w.direction, w.day_type, w.service, r.gate_id
        FROM release_observations AS ro JOIN observations AS o ON o.id = ro.observation_id
        JOIN boarding_windows AS w ON w.id = o.window_id JOIN routes AS r ON r.id = w.route_id
        WHERE ro.release_code = ? ORDER BY o.id
    ''', (code,))]
    return {'id': release['code'], 'asOf': release['as_of'], 'validThrough': release['valid_through'],
            'source': release['source'], 'publishedAt': release['published_at'], 'campus': release['campus'],
            'service': release['service'], 'window': [release['window_start'], release['window_end']],
            'teachingWeeks': [row[0] for row in conn.execute('SELECT starts_on FROM teaching_weeks ORDER BY starts_on')],
            'trips': trips, 'rows': rows}


def queue(conn):
    return [
        {'row': observation_json(row), 'condition': row['condition'], 'note': row['note'],
         'stage': row['stage'], 'submittedAt': row['submitted_at'], 'reviewedAt': row['reviewed_at'],
         'reason': row['reason'], 'release': row['published_in']}
        for row in conn.execute('''
            SELECT o.*, w.route_id, w.direction, w.day_type, w.service, r.gate_id,
              (SELECT d.code FROM release_observations AS ro JOIN data_releases AS d ON d.code = ro.release_code
               WHERE ro.observation_id = o.id AND d.sequence IS NOT NULL ORDER BY d.sequence LIMIT 1) AS published_in
            FROM observations AS o JOIN boarding_windows AS w ON w.id = o.window_id
            JOIN routes AS r ON r.id = w.route_id WHERE o.id >= 8 ORDER BY o.id
        ''')
    ]


def feedback_data(conn):
    return {
        'tests': [dict(row) for row in conn.execute('''
            SELECT case_id AS caseId, result, comment, role, release_code AS release, recorded_at AS at
            FROM feedback ORDER BY id
        ''')],
        'outcomes': [dict(row) for row in conn.execute('''
            SELECT route_id AS route, release_code AS release, saved_at AS savedAt,
                   result, reported_at AS at, scenario FROM journey_outcomes ORDER BY reported_at
        ''')],
    }


def inspect_data(conn):
    # Each name and statement is fixed in the application, never derived from the request.
    counts = conn.execute('''
        SELECT (SELECT COUNT(*) FROM routes) AS routes,
               (SELECT COUNT(*) FROM boarding_windows) AS windows,
               (SELECT COUNT(*) FROM observations) AS observations,
               (SELECT COUNT(*) FROM data_releases WHERE sequence IS NOT NULL) AS releases,
               (SELECT COUNT(*) FROM journeys) AS journeys,
               (SELECT COUNT(*) FROM feedback) AS feedback,
               (SELECT COUNT(*) FROM trip_reports) AS trip_reports
    ''').fetchone()
    audit = [{'action': row['action'], 'role': row['role'], 'at': row['occurred_at'],
              'observation': observation_id(row['observation_id']) if row['observation_id'] else None,
              'release': row['release_code']}
             for row in conn.execute('SELECT * FROM audit_events ORDER BY id DESC LIMIT 5')]
    totals = [dict(row) for row in conn.execute('SELECT * FROM published_gate_totals ORDER BY gate_id DESC')]
    return {'counts': dict(counts), 'audit': audit, 'totals': totals, 'schemaVersion': SCHEMA_VERSION}


def current_journey(conn, device_id):
    row = conn.execute('''
        SELECT j.*, jo.result AS outcome FROM journeys AS j LEFT JOIN journey_outcomes AS jo ON j.id = jo.journey_id
        WHERE j.device_id = ?
    ''', (device_id,)).fetchone()
    if row is None:
        return None
    return {'id': row['id'], 'request': json.loads(row['request_json']), 'main': json.loads(row['main_json']),
            'planB': json.loads(row['backup_json']) if row['backup_json'] else None,
            'release': row['release_code'], 'scenario': bool(row['scenario']), 'savedAt': row['saved_at'], 'outcome': row['outcome']}


def state(conn, role, device_id, include_scenarios=False):
    out = {'role': role, 'active': get_release(conn, active_code(conn))}
    if role == 'student':
        out['plan'] = current_journey(conn, device_id)
        out['tripReports'] = trip_reports(conn, device_id)
    if role in ('observer', 'manager'):
        out['queue'] = queue(conn)
    if role == 'manager':
        out['feedback'] = feedback_data(conn)
        out['database'] = inspect_data(conn)
    if include_scenarios:
        scenarios = [('base', BASE_RELEASE), *conn.execute('SELECT scenario, code FROM data_releases WHERE scenario IS NOT NULL')]
        out['scenarios'] = {key: get_release(conn, code) for key, code in scenarios}
    return out


def log_change(conn, action, role, obs=None, release=None):
    conn.execute('INSERT INTO audit_events (action,role,observation_id,release_code,occurred_at) VALUES (?,?,?,?,?)',
                 (action, role, obs, release, timestamp()))


def minute(value):
    if not isinstance(value, str) or not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d', value, re.ASCII):
        return None
    return int(value[:2]) * 60 + int(value[3:])


def number(value, field):
    if type(value) is int and 0 <= value <= MAX_SAFE_INT:
        return value
    if isinstance(value, str) and len(value) <= 16 and re.fullmatch(r'[0-9]+', value) and int(value) <= MAX_SAFE_INT:
        return int(value)
    raise Problem(field, field=field)


def teaching_weeks(release):
    return {week for week in [date.fromisoformat(value) for value in release['teachingWeeks'] if value <= DEMO_DATE.isoformat()][-4:]}


def submit_observation(conn, role, _device, body):
    checked_role(role, 'observer')
    release = get_release(conn, active_code(conn))
    window = conn.execute('''
        SELECT id, starts_at, ends_at FROM boarding_windows
        WHERE route_id = ? AND campus = ? AND service = ? AND starts_at = ? AND ends_at = ?
          AND direction = 'campus' AND day_type = 'teaching'
    ''', (body.get('route') if isinstance(body.get('route'), str) else '', release['campus'],
          release['service'], *release['window'])).fetchone()
    if window is None:
        raise Problem('route', field='route')
    day = body.get('date')
    try:
        observed = date.fromisoformat(day)
        if observed.isoformat() != day or observed > DEMO_DATE or observed.weekday() >= 5 or (
            observed - timedelta(days=observed.weekday())
        ) not in teaching_weeks(release):
            raise ValueError()
    except (ValueError, TypeError):
        raise Problem('date', field='date') from None
    depart = body.get('time')
    if minute(depart) is None or not window['starts_at'] <= depart < window['ends_at']:
        raise Problem('time', field='time')
    attempts = number(body.get('attempts'), 'attempts')
    left = number(body.get('left'), 'left')
    if attempts == 0:
        raise Problem('attempts', field='attempts')
    if left > attempts:
        raise Problem('left', field='left')
    condition = body.get('condition')
    if not isinstance(condition, str) or condition not in CONDITIONS:
        raise Problem('condition', field='condition')
    note = body.get('note', '')
    if not isinstance(note, str) or len(note) > 300 or (condition != 'normal' and not note.strip()):
        raise Problem('note', field='note')
    if conn.execute('''
        SELECT 1 FROM observations WHERE window_id=? AND observed_on=? AND departure=? AND stage <> 'rejected'
    ''', (window['id'], day, depart)).fetchone():
        raise Problem('duplicate', 409, 'time')
    identifier = conn.execute('''
        INSERT INTO observations (window_id, observed_on, departure, attempts, left_behind, condition, note, stage, submitted_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    ''', (window['id'], day, depart, attempts, left, condition, note.strip(), timestamp())).lastrowid
    log_change(conn, 'submit', role, obs=identifier)
    return {'id': observation_id(identifier)}


def review_observation(conn, role, _device, body):
    checked_role(role, 'manager')
    display_id = body.get('id')
    identifier = int(display_id[4:]) if isinstance(display_id, str) and re.fullmatch(r'OBS-[0-9]{3,12}', display_id) else 0
    record = conn.execute('SELECT * FROM observations WHERE id=? AND stage IN (\'pending\',\'staged\')', (identifier,)).fetchone()
    decision = body.get('decision')
    if record is None or decision not in ('approve', 'reject') or (decision == 'approve' and record['stage'] != 'pending'):
        raise Problem('missing', 409)
    if decision == 'approve' and record['condition'] != 'normal':
        raise Problem('exception')
    reason = body.get('reason') if decision == 'reject' else None
    if decision == 'reject' and (not isinstance(reason, str) or reason not in REASONS):
        raise Problem('reason')
    stage = 'staged' if decision == 'approve' else 'rejected'
    conn.execute('UPDATE observations SET stage=?, reason=?, reviewed_at=? WHERE id=?', (stage, reason, timestamp(), identifier))
    log_change(conn, decision, role, obs=identifier)
    return {'id': observation_id(identifier), 'stage': stage}


def publish(conn, role, _device, body):
    checked_role(role, 'manager')
    previous = active_code(conn)
    staged_ids = [row[0] for row in conn.execute("SELECT id FROM observations WHERE stage='staged' ORDER BY id")]
    if not staged_ids:
        raise Problem('noDraft', 409)
    if previous != body.get('release') or [observation_id(i) for i in staged_ids] != body.get('staged'):
        raise Problem('stale', 409)
    version = conn.execute('SELECT sequence FROM data_releases WHERE code=?', (previous,)).fetchone()[0] + 1
    code = f'MIS-PILOT-v{version}'
    conn.execute('''
        INSERT INTO data_releases
        SELECT ?, ?, NULL, ?, valid_through, campus, service, window_start, window_end, source, ?
        FROM data_releases WHERE code = ?
    ''', (code, version, DEMO_DATE.isoformat(), timestamp(), previous))
    conn.execute('''
        INSERT INTO release_routes
        SELECT ?, route_id, fare, walk_minutes, earliest_minutes, latest_minutes, schedule_start, schedule_end
        FROM release_routes WHERE release_code = ?
    ''', (code, previous))
    conn.execute('''
        INSERT INTO release_observations SELECT ?, observation_id FROM release_observations WHERE release_code = ?
    ''', (code, previous))
    conn.executemany('INSERT INTO release_observations VALUES (?,?)', [(code, i) for i in staged_ids])
    conn.execute("UPDATE observations SET stage='published' WHERE stage='staged'")
    conn.execute('UPDATE active_release SET release_code = ? WHERE singleton = 1', (code,))
    log_change(conn, 'publish', role, release=code)
    return {'release': code}


def add_feedback(conn, role, _device, body):
    case_id, result, comment = body.get('caseId'), body.get('result'), body.get('comment', '')
    if not isinstance(case_id, str) or case_id not in FEEDBACK_CASES or result not in ('complete', 'blocked') or (
        not isinstance(comment, str) or len(comment) > 300
    ):
        raise Problem('feedback')
    conn.execute('INSERT INTO feedback (case_id,result,comment,role,release_code,recorded_at) VALUES (?,?,?,?,?,?)',
                 (case_id, result, comment.strip(), role, active_code(conn), timestamp()))
    return {}


def trip_reports(conn, device_id):
    return [{'id': f"tr-{row['id']}", 'route': row['route_number'], 'stop': STOPS[row['gate_id']],
             'campus': row['campus'], 'type': row['outcome'], 'crowd': row['crowd'], 'note': row['note'],
             'observedAt': row['observed_at'], 'date': row['observed_at'].replace('T', ' '),
             'savedAt': row['submitted_at'], 'journeyRef': '', 'direction': 'campus-bound'}
            for row in conn.execute('SELECT * FROM trip_reports WHERE device_id=? ORDER BY id DESC', (device_id,))]


def add_trip_report(conn, role, device_id, body):
    checked_role(role, 'student')
    stop = next((key for key, label in STOPS.items() if label == body.get('stop')), None)
    route, campus, outcome, crowd = (body.get(key) for key in ('route', 'campus', 'type', 'crowd'))
    note, observed_at = body.get('note', ''), body.get('observedAt')
    if not stop or route not in ('170', '53', '99', '8') or campus not in (
        'HCMUT', 'HCMUS', 'UIT', 'UEL', 'IU', 'USSH', 'UHS'
    ) or outcome not in ('boarded', 'no_board', 'full', 'wait', 'late', 'other') or crowd not in (
        '', 'low', 'moderate', 'high', 'very_high'
    ) or not isinstance(note, str) or len(note) > 180 or not isinstance(observed_at, str):
        raise Problem('invalid')
    try:
        local_zone = timezone(timedelta(hours=7))
        observed = datetime.fromisoformat(observed_at)
        if observed.tzinfo is not None or observed.replace(tzinfo=local_zone) > datetime.now(local_zone) + timedelta(minutes=5):
            raise ValueError()
        observed_at = observed.isoformat(timespec='minutes')
    except ValueError:
        raise Problem('invalid') from None
    if conn.execute('''
        SELECT 1 FROM trip_reports WHERE device_id=? AND gate_id=? AND route_number=? AND campus=?
             AND outcome=? AND observed_at=?
    ''', (device_id, stop, route, campus, outcome, observed_at)).fetchone():
        raise Problem('duplicate', 409)
    conn.execute('''
        INSERT INTO trip_reports (device_id,gate_id,route_number,campus,outcome,crowd,note,observed_at,submitted_at)
        VALUES (?,?,?,?,?,?,?,?,?)
    ''', (device_id, stop, route, campus, outcome, crowd, note.strip(), observed_at, timestamp()))
    return {}


def delete_trip_report(conn, role, device_id, body):
    checked_role(role, 'student')
    identifier = body.get('id')
    if identifier == 'all':
        conn.execute('DELETE FROM trip_reports WHERE device_id=?', (device_id,))
    elif isinstance(identifier, str) and re.fullmatch(r'tr-[0-9]{1,12}', identifier):
        if not conn.execute('DELETE FROM trip_reports WHERE device_id=? AND id=?', (device_id, int(identifier[3:]))).rowcount:
            raise Problem('stale', 409)
    else:
        raise Problem('invalid')
    return {}


BAND_RANK = {'onTime': 0, 'uncertain': 1, 'late': 2}


def risk_level(share, known=True):
    if not known or share is None:
        return 'unknown'
    if share < 0.10:
        return 'low'
    if share < 0.30:
        return 'medium'
    return 'high'


def display_percent(share):
    if share is None:
        return None
    return f'{floor(share * 100 + 0.5)}%'


def evidence_for(trip, release, departure):
    start, end = map(minute, release['window'])
    if not start <= departure + trip['walk'] < end:
        return None
    weeks = teaching_weeks(release)
    comparable = []
    for row in release['rows']:
        day = date.fromisoformat(row['date'])
        if row['route'] == trip['id'] and row['gate'] == trip['gate'] and row['direction'] == 'campus' and (
            row['dayType'] == 'teaching' and row['service'] == release['service'] and day <= DEMO_DATE
            and (day - timedelta(days=day.weekday())) in weeks and start <= minute(row['time']) < end
        ):
            comparable.append(row)
    days = sorted({row['date'] for row in comparable})
    if len(comparable) < 3 or len(days) < 2:
        return None
    attempts = sum(row['attempts'] for row in comparable)
    left = sum(row['left'] for row in comparable)
    if attempts <= 0:
        return None
    share = left / attempts
    return {'known': True, 'attempts': attempts, 'left': left, 'departures': len(comparable),
            'days': len(days), 'first': days[0], 'last': days[-1], 'share': share,
            'level': risk_level(share, True), 'displayPct': display_percent(share)}


def _non_risk_key(item):
    return (BAND_RANK[item['band']], item['latest'], item['fare'], item['walk'], item['id'].casefold())


def _bus_key(item):
    return (BAND_RANK[item['band']], item['evidence']['share'], item['latest'], item['fare'], item['walk'], item['id'].casefold())


def find_plan_b(main_option, ranked_list):
    if not main_option:
        return None
    return next((item for item in ranked_list if item.get('eligible') and item['mode'] == 'bus' and item['id'] != main_option['id']), None)


def ranked_options(request, release):
    if not isinstance(request, dict) or request.get('campus') != release['campus'] or request.get('gate') not in ('front', 'back'):
        raise Problem('plan')
    depart = minute(request.get('depart'))
    deadline = minute(request.get('deadline'))
    if depart is None or deadline is None or depart >= deadline or request.get('priority', 'default') not in ('default', 'boarding'):
        raise Problem('plan')
    budget = number(request.get('budget'), 'budget')
    walk = number(request.get('walk'), 'walk')
    if DEMO_DATE.isoformat() > release['validThrough']:
        return []
    options = []
    for trip in release['trips']:
        if trip['fare'] > budget or trip['walk'] > walk:
            continue
        evidence = evidence_for(trip, release, depart) if trip['mode'] == 'bus' and trip['schedule'] else None
        if trip['mode'] == 'bus' and evidence is None:
            continue
        earliest, latest = (depart + length for length in trip['duration'])
        band = 'onTime' if latest <= deadline else 'late' if earliest > deadline else 'uncertain'
        options.append({**trip, 'earliest': earliest, 'latest': latest, 'band': band,
                        'evidence': evidence, 'reasons': [], 'eligible': True})
    buses = sorted((item for item in options if item['mode'] == 'bus'), key=_bus_key)
    non_buses = sorted((item for item in options if item['mode'] != 'bus'), key=_non_risk_key)
    ranked = []
    bi, ni = 0, 0
    while bi < len(buses) and ni < len(non_buses):
        if _non_risk_key(buses[bi]) <= _non_risk_key(non_buses[ni]):
            ranked.append(buses[bi])
            bi += 1
        else:
            ranked.append(non_buses[ni])
            ni += 1
    ranked.extend(buses[bi:])
    ranked.extend(non_buses[ni:])
    return ranked


def save_journey(conn, role, device_id, body):
    checked_role(role, 'student')
    code, scenario = body.get('release'), body.get('scenario')
    if not isinstance(code, str) or type(scenario) is not bool:
        raise Problem('plan')
    if scenario:
        if code != BASE_RELEASE and not conn.execute(
            'SELECT 1 FROM data_releases WHERE code=? AND scenario IS NOT NULL', (code,)
        ).fetchone():
            raise Problem('missingRelease', 409)
    elif code != active_code(conn):
        raise Problem('stale', 409)
    request = body.get('request')
    ranked = ranked_options(request, get_release(conn, code))
    main = next((item for item in ranked if item['id'] == body.get('choice')), None)
    if main is None:
        raise Problem('plan')
    backup = find_plan_b(main, ranked)
    desired = {key: request.get(key, 'default' if key == 'priority' else '') for key in ('campus', 'gate', 'depart', 'deadline', 'budget', 'walk', 'priority')}
    conn.execute('''
        INSERT INTO journeys VALUES (?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(device_id) DO UPDATE SET id=excluded.id, release_code=excluded.release_code,
          main_route_id=excluded.main_route_id, backup_route_id=excluded.backup_route_id, scenario=excluded.scenario,
          saved_at=excluded.saved_at, request_json=excluded.request_json, main_json=excluded.main_json,
          backup_json=excluded.backup_json
    ''', (secrets.token_hex(12), device_id, code, main['id'], backup['id'] if backup else None, int(scenario),
          timestamp(), json.dumps(desired), json.dumps(main), json.dumps(backup) if backup else None))
    return {}


def delete_journey(conn, role, device_id, body):
    checked_role(role, 'student')
    if not isinstance(body.get('id'), str) or conn.execute(
        'DELETE FROM journeys WHERE device_id=? AND id=?', (device_id, body['id'])
    ).rowcount != 1:
        raise Problem('stale', 409)
    return {}


def add_outcome(conn, role, device_id, body):
    checked_role(role, 'student')
    result = body.get('result')
    if result not in ('boarded', 'missed'):
        raise Problem('plan')
    row = conn.execute('SELECT * FROM journeys WHERE device_id=?', (device_id,)).fetchone()
    if not row or row['id'] != body.get('id'):
        raise Problem('stale', 409)
    if conn.execute('SELECT mode FROM routes WHERE id=?', (row['main_route_id'],)).fetchone()[0] != 'bus':
        raise Problem('plan')
    conn.execute('''
        INSERT INTO journey_outcomes VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(journey_id) DO NOTHING
    ''', (row['id'], device_id, row['release_code'], row['main_route_id'], row['scenario'], row['saved_at'], result, timestamp()))
    return {}
