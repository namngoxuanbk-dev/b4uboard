
(() => {
  'use strict';

  const M = window.B4UMISModel;
  const DATE = '2026-12-01';
  const ALERT_RATE = 0.15;
  const EXAMPLES = Object.freeze({
    normal: {route: 'R2', date: '2026-11-26', time: '06:41', attempts: '30', left: '3', condition: 'normal', note: ''},
    warning: {route: 'R2', date: '2026-11-27', time: '06:42', attempts: '40', left: '32', condition: 'normal', note: ''},
    invalid: {route: 'R2', date: '2026-11-26', time: '06:41', attempts: '30', left: '31', condition: 'normal', note: ''},
  });

  let initial;
  try {
    initial = JSON.parse(document.getElementById('b4u-database-initial').textContent);
  } catch {}
  if (!initial?.active || M.validateRelease(initial.active)) initial = null;
  let active = initial?.active || null;
  let plan = initial?.plan || null;
  let reports = initial?.tripReports || [];
  let connected = Boolean(active);
  let role = 'student';
  let sequence = Promise.resolve();
  const snapshots = new Map(initial ? [['student', initial]] : []);
  const tokens = new Map();
  const emptyFeedback = {tests: [], outcomes: []};

  const total = rows => {
    const attempts = rows.reduce((sum, row) => sum + row.attempts, 0);
    const left = rows.reduce((sum, row) => sum + row.left, 0);
    return {attempts, left, departures: rows.length, rate: attempts ? left / attempts : null};
  };

  function dashboard(release, filters) {
    const routes = release.trips.filter(trip => trip.mode === 'bus' && (!filters.gate || filters.gate === trip.gate));
    const allRows = routes.flatMap(trip => M.comparableRows(release, trip, M.minute(release.window[0]), DATE));
    const days = [...new Set(allRows.map(row => row.date))].sort();
    const rows = allRows.filter(row => !filters.day || row.date === filters.day)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
    const groups = routes.map(trip => {
      const summary = M.estimate({...release, rows}, trip, M.minute(release.window[0]), DATE);
      return {...total(rows.filter(row => row.route === trip.id)), trip, known: summary.known, days: summary.days};
    });
    const trend = [...new Set(rows.map(row => row.date))].map(date => ({date, ...total(rows.filter(row => row.date === date))}));
    return {...total(rows), covered: groups.filter(group => group.known).length, groups, trend, rows, days};
  }

  async function json(path, body, token) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const headers = {'Accept': 'application/json'};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    try {
      const response = await fetch(path, {method: body === undefined ? 'GET' : 'POST', headers,
        body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin',
        signal: controller.signal, cache: 'no-store'});
      const result = await response.json();
      connected = response.status !== 503;
      return result;
    } catch {
      connected = false;
      return {ok: false, code: 'network'};
    } finally {
      clearTimeout(timeout);
    }
  }

  async function call(path, body, actor) {
    if (!initial) return {ok: false, code: 'network'};
    if (actor === 'student') return json(path, body);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (!tokens.has(actor)) {
        const auth = await json('/api/demo-role', {role: actor});
        if (!auth.ok) return auth;
        tokens.set(actor, auth.token);
      }
      const result = await json(path, body, tokens.get(actor));
      if (result.code !== 'session') return result;
      tokens.delete(actor);
    }
    return {ok: false, code: 'session'};
  }

  function applyState(result) {
    if (!result.ok || !result.state) return;
    const data = result.state;
    active = data.active;
    if (data.role === 'student') {
      plan = data.plan;
      reports = data.tripReports;
    }
    snapshots.set(data.role, data);
  }

  function request(path, body, actor = role) {
    const pending = sequence.then(async () => {
      const result = await call(path, body, actor);
      applyState(result);
      if (['stale', 'missing', 'noDraft'].includes(result.code)) applyState(await call('/api/state', undefined, actor));
      return result;
    });
    sequence = pending.catch(() => {});
    return pending;
  }

  const office = Object.freeze({
    setRole(next) { role = next; },
    role: () => role,
    ready: () => snapshots.has(role),
    connected: () => connected,
    readRelease: () => active,
    scenario: name => initial?.scenarios?.[name] || null,
    queue: () => snapshots.get(role)?.queue || [],
    plan: () => plan,
    refresh: (actor = role) => request('/api/state', undefined, actor),
    submit: entry => request('/api/observations', entry),
    review: (id, decision, reason) => request('/api/review', {id, decision, reason}),
    publish: () => request('/api/releases', {
      release: snapshots.get(role)?.active.id,
      staged: (snapshots.get(role)?.queue || []).filter(item => item.stage === 'staged').map(item => item.row.id),
    }),
    saveJourney: data => request('/api/journey/save', data, 'student'),
    deleteJourney: id => request('/api/journey/delete', {id}, 'student'),
    trackOutcome: (id, result) => request('/api/journey/outcome', {id, result}, 'student'),
    tripReports: () => reports,
    addTripReport: entry => request('/api/trip-reports', entry, 'student'),
    deleteTripReport: id => request('/api/trip-reports/delete', {id}, 'student'),
    addFeedback: data => request('/api/feedback', data),
    feedback: () => role === 'manager' ? snapshots.get('manager')?.feedback || emptyFeedback : null,
    database: () => role === 'manager' ? snapshots.get('manager')?.database : null,
    report(filters = {}) {
      const data = role === 'manager' && snapshots.get('manager');
      if (!data) return null;
      const staged = data.queue.filter(item => item.stage === 'staged');
      const isDraft = filters.dataset === 'draft' && staged.length > 0;
      const release = isDraft ? {...data.active,
        id: 'MIS-PILOT-v' + (Number(data.active.id.match(/v(\d+)$/)?.[1]) + 1),
        asOf: DATE, rows: [...data.active.rows, ...staged.map(item => item.row)],
      } : data.active;
      return {release, active: data.active.id, isDraft, staged: staged.length,
        pending: data.queue.filter(item => item.stage === 'pending').length, queue: data.queue,
        ...dashboard(release, filters)};
    },
  });
  window.B4UMISOps = Object.freeze({office, DATE, ALERT_RATE, EXAMPLES});
  if (!initial && location.protocol === 'file:') {
    const notice = document.createElement('p');
    notice.className = 'b4u-db-start';
    notice.setAttribute('role', 'alert');
    notice.textContent = 'Mở START_B4UBOARD.bat hoặc chạy python3 server.py để kết nối cơ sở dữ liệu.';
    document.body.append(notice);
  }
})();
