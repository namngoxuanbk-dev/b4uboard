CREATE TABLE gates (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL
);

CREATE TABLE routes (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('bus', 'ride', 'walk')),
    gate_id TEXT REFERENCES gates(id),
    CHECK ((mode = 'bus') = (gate_id IS NOT NULL))
);

CREATE TABLE boarding_windows (
    id INTEGER PRIMARY KEY,
    route_id TEXT NOT NULL REFERENCES routes(id),
    campus TEXT NOT NULL,
    direction TEXT NOT NULL,
    service TEXT NOT NULL,
    day_type TEXT NOT NULL,
    starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    CHECK (starts_at < ends_at),
    UNIQUE (route_id, campus, direction, service, day_type, starts_at, ends_at)
);

CREATE TABLE teaching_weeks (
    starts_on TEXT PRIMARY KEY
);

CREATE TABLE observations (
    id INTEGER PRIMARY KEY,
    window_id INTEGER NOT NULL REFERENCES boarding_windows(id),
    observed_on TEXT NOT NULL,
    departure TEXT NOT NULL,
    attempts INTEGER NOT NULL CHECK (typeof(attempts) = 'integer' AND attempts > 0),
    left_behind INTEGER NOT NULL
        CHECK (typeof(left_behind) = 'integer' AND left_behind BETWEEN 0 AND attempts),
    condition TEXT NOT NULL CHECK (condition IN ('normal', 'disrupted', 'mismatch')),
    note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 300),
    stage TEXT NOT NULL CHECK (stage IN ('pending', 'staged', 'rejected', 'published')),
    submitted_at TEXT NOT NULL,
    reviewed_at TEXT,
    reason TEXT CHECK (reason IN ('disrupted', 'mismatch', 'verify')),
    CHECK (condition = 'normal' OR length(trim(note)) > 0),
    CHECK (condition = 'normal' OR stage IN ('pending', 'rejected'))
);

CREATE UNIQUE INDEX one_observation_per_departure
ON observations(window_id, observed_on, departure) WHERE stage <> 'rejected';

CREATE TRIGGER departure_in_window BEFORE INSERT ON observations
WHEN NOT EXISTS (
    SELECT 1 FROM boarding_windows AS w WHERE w.id = NEW.window_id
    AND NEW.departure >= w.starts_at AND NEW.departure < w.ends_at
)
BEGIN
    SELECT RAISE(ABORT, 'Departure is outside the boarding window');
END;

CREATE TRIGGER protect_published_observation BEFORE UPDATE ON observations
WHEN OLD.stage = 'published'
BEGIN
    SELECT RAISE(ABORT, 'Published observations are immutable');
END;

CREATE TABLE data_releases (
    code TEXT PRIMARY KEY,
    sequence INTEGER UNIQUE,
    scenario TEXT UNIQUE CHECK (scenario IN ('priority', 'unknown', 'expired')),
    as_of TEXT NOT NULL,
    valid_through TEXT NOT NULL CHECK (valid_through >= as_of),
    campus TEXT NOT NULL,
    service TEXT NOT NULL,
    window_start TEXT NOT NULL,
    window_end TEXT NOT NULL CHECK (window_end > window_start),
    source TEXT NOT NULL,
    published_at TEXT NOT NULL,
    CHECK ((sequence IS NULL) <> (scenario IS NULL))
);

CREATE TABLE release_routes (
    release_code TEXT NOT NULL REFERENCES data_releases(code),
    route_id TEXT NOT NULL REFERENCES routes(id),
    fare INTEGER NOT NULL CHECK (fare >= 0),
    walk_minutes INTEGER NOT NULL CHECK (walk_minutes >= 0),
    earliest_minutes INTEGER NOT NULL CHECK (earliest_minutes >= 0),
    latest_minutes INTEGER NOT NULL CHECK (latest_minutes >= earliest_minutes),
    schedule_start TEXT,
    schedule_end TEXT,
    CHECK ((schedule_start IS NULL AND schedule_end IS NULL) OR
           (schedule_start IS NOT NULL AND schedule_end IS NOT NULL AND schedule_start < schedule_end)),
    PRIMARY KEY (release_code, route_id)
) WITHOUT ROWID;

CREATE TABLE release_observations (
    release_code TEXT NOT NULL REFERENCES data_releases(code),
    observation_id INTEGER NOT NULL REFERENCES observations(id),
    PRIMARY KEY (release_code, observation_id)
) WITHOUT ROWID;

CREATE TABLE active_release (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    release_code TEXT NOT NULL REFERENCES data_releases(code)
);

CREATE TABLE demo_devices (
    id INTEGER PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
);

CREATE TABLE journeys (
    id TEXT PRIMARY KEY,
    device_id INTEGER NOT NULL UNIQUE REFERENCES demo_devices(id),
    release_code TEXT NOT NULL REFERENCES data_releases(code),
    main_route_id TEXT NOT NULL REFERENCES routes(id),
    backup_route_id TEXT REFERENCES routes(id),
    scenario INTEGER NOT NULL CHECK (scenario IN (0, 1)),
    saved_at TEXT NOT NULL,
    request_json TEXT NOT NULL,
    main_json TEXT NOT NULL,
    backup_json TEXT,
    CHECK (main_route_id <> backup_route_id)
);

CREATE TABLE journey_outcomes (
    journey_id TEXT PRIMARY KEY,
    device_id INTEGER NOT NULL REFERENCES demo_devices(id),
    release_code TEXT NOT NULL REFERENCES data_releases(code),
    route_id TEXT NOT NULL REFERENCES routes(id),
    scenario INTEGER NOT NULL CHECK (scenario IN (0, 1)),
    saved_at TEXT NOT NULL,
    result TEXT NOT NULL CHECK (result IN ('boarded', 'missed')),
    reported_at TEXT NOT NULL
);

CREATE TABLE feedback (
    id INTEGER PRIMARY KEY,
    case_id TEXT NOT NULL CHECK (case_id IN ('morning', 'unknown', 'bounds', 'publish', 'offline')),
    result TEXT NOT NULL CHECK (result IN ('complete', 'blocked')),
    comment TEXT NOT NULL CHECK (length(comment) <= 300),
    role TEXT NOT NULL CHECK (role IN ('student', 'observer', 'manager')),
    release_code TEXT NOT NULL REFERENCES data_releases(code),
    recorded_at TEXT NOT NULL
);

CREATE TABLE trip_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id INTEGER NOT NULL REFERENCES demo_devices(id),
    gate_id TEXT NOT NULL REFERENCES gates(id),
    route_number TEXT NOT NULL CHECK (route_number IN ('170', '53', '99', '8')),
    campus TEXT NOT NULL CHECK (campus IN ('HCMUT', 'HCMUS', 'UIT', 'UEL', 'IU', 'USSH', 'UHS')),
    outcome TEXT NOT NULL CHECK (outcome IN ('boarded', 'no_board', 'full', 'wait', 'late', 'other')),
    crowd TEXT NOT NULL CHECK (crowd IN ('', 'low', 'moderate', 'high', 'very_high')),
    note TEXT NOT NULL CHECK (length(note) <= 180),
    observed_at TEXT NOT NULL,
    submitted_at TEXT NOT NULL,
    UNIQUE (device_id, gate_id, route_number, campus, outcome, observed_at)
);

CREATE TABLE audit_events (
    id INTEGER PRIMARY KEY,
    action TEXT NOT NULL CHECK (action IN ('submit', 'approve', 'reject', 'publish')),
    role TEXT NOT NULL CHECK (role IN ('observer', 'manager')),
    observation_id INTEGER REFERENCES observations(id),
    release_code TEXT REFERENCES data_releases(code),
    occurred_at TEXT NOT NULL
);

CREATE VIEW published_gate_totals AS
SELECT s.release_code, r.gate_id,
       COUNT(o.id) AS departures, SUM(o.attempts) AS attempts, SUM(o.left_behind) AS left_behind
FROM active_release AS s
JOIN release_observations AS ro ON ro.release_code = s.release_code
JOIN observations AS o ON o.id = ro.observation_id
JOIN boarding_windows AS w ON w.id = o.window_id
JOIN routes AS r ON r.id = w.route_id
GROUP BY s.release_code, r.gate_id;

PRAGMA user_version = 1;
