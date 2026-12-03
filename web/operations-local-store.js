(() => {
  'use strict';

  const M = globalThis.B4UMISModel;
  const DATE = '2026-12-01';
  const ALERT_RATE = 0.15;
  const STORAGE_KEY = 'b4uboard-track-b-office-v2';
  const LEGACY_STORAGE_KEY = 'b4uboard-track-b-office-v1';
  const CASES = ['morning', 'unknown', 'bounds', 'publish', 'offline'];
  const CONDITIONS = ['normal', 'disrupted', 'mismatch'];
  const ROLES = ['student', 'observer', 'manager'];
  const clone = data => JSON.parse(JSON.stringify(data));
  const now = () => new Date().toISOString();
  const base = M.fixture('base');
  const bus = release => release.trips.filter(trip => trip.mode === 'bus');
  const smallText = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const whole = value => /^\d+$/.test(String(value ?? '')) && Number.isSafeInteger(Number(value));
  const observationKey = row => [row.route, row.date, row.time].join('|');
  const total = rows => {
    const attempts = rows.reduce((sum, row) => sum + row.attempts, 0);
    const left = rows.reduce((sum, row) => sum + row.left, 0);
    return {attempts, left, departures: rows.length, rate: attempts ? left / attempts : null};
  };

  const EXAMPLES = {
    normal: {route: 'R2', date: '2026-11-26', time: '06:41', attempts: '30', left: '3', condition: 'normal', note: ''},
    warning: {route: 'R2', date: '2026-11-27', time: '06:42', attempts: '40', left: '32', condition: 'normal', note: ''},
    invalid: {route: 'R2', date: '2026-11-26', time: '06:41', attempts: '30', left: '31', condition: 'normal', note: ''},
  };

  function makeRow(entry, release, id) {
    const route = bus(release).find(option => option.id === entry.route);
    return {id, route: route.id, gate: route.gate, date: entry.date, time: entry.time,
      attempts: Number(entry.attempts), left: Number(entry.left), status: 'accepted',
      direction: 'campus', dayType: 'teaching', service: release.service};
  }

  function demoState() {
    const row = makeRow({route: 'R1', date: '2026-11-26', time: '06:43', attempts: 38, left: 10}, base, 'OBS-008');
    return {
      revision: 0, serial: 8, version: 1, active: clone(base), history: [],
      queue: [{row, condition: 'normal', note: '', stage: 'pending', submittedAt: '2026-11-26T00:00:00.000Z'}],
      feedback: [], outcomes: {},
    };
  }

  function validState(value) {
    return value && Number.isSafeInteger(value.revision) && Number.isSafeInteger(value.serial)
      && Number.isSafeInteger(value.version) && Array.isArray(value.queue) && Array.isArray(value.history)
      && Array.isArray(value.feedback) && value.outcomes && !M.validateRelease(value.active);
  }

  function candidate(state) {
    const next = clone(state.active);
    next.id = 'MIS-PILOT-v' + (state.version + 1);
    next.asOf = DATE;
    next.rows.push(...state.queue.filter(item => item.stage === 'staged').map(item => clone(item.row)));
    return next;
  }

  function checkEntry(entry, state) {
    if (!bus(state.active).some(trip => trip.id === entry.route)) return ['route', 'route'];
    const date = String(entry.date ?? '');
    const parsed = new Date(date + 'T00:00:00Z');
    const start = state.active.teachingWeeks.filter(week => week <= DATE).slice(-4)[0];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date
      || date < start || date > DATE || parsed.getUTCDay() === 0 || parsed.getUTCDay() === 6) return ['date', 'date'];
    const time = M.minute(entry.time);
    const [first, last] = state.active.window.map(M.minute);
    if (time === null || time < first || time >= last) return ['time', 'time'];
    if (!whole(entry.attempts) || Number(entry.attempts) <= 0) return ['attempts', 'attempts'];
    if (!whole(entry.left) || Number(entry.left) > Number(entry.attempts)) return ['left', 'left'];
    if (!CONDITIONS.includes(entry.condition)) return ['condition', 'condition'];
    if (entry.condition !== 'normal' && !smallText(entry.note)) return ['note', 'note'];
    const key = observationKey(entry);
    if (state.active.rows.some(row => observationKey(row) === key)
      || state.queue.some(item => item.stage !== 'rejected' && observationKey(item.row) === key)) return ['duplicate', 'time'];
    return null;
  }

  function dashboard(release, filters) {
    const routeList = bus(release).filter(trip => !filters.gate || filters.gate === trip.gate);
    const allRows = routeList.flatMap(trip => M.comparableRows(release, trip, M.minute(release.window[0]), DATE));
    const days = [...new Set(allRows.map(row => row.date))].sort();
    const rows = allRows.filter(row => !filters.day || row.date === filters.day)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
    const groups = routeList.map(trip => {
      const summary = M.estimate({...release, rows}, trip, M.minute(release.window[0]), DATE);
      return {...total(rows.filter(row => row.route === trip.id)), trip, known: summary.known, days: summary.days};
    });
    const trend = [...new Set(rows.map(row => row.date))].map(date => ({date, ...total(rows.filter(row => row.date === date))}));
    return {...total(rows), covered: groups.filter(group => group.known).length, groups, trend, rows, days};
  }

  function store(storage) {
    let role = 'student';
    let state = demoState();
    function synced() {
      try {
        const incoming = JSON.parse(storage?.getItem(STORAGE_KEY) ?? storage?.getItem(LEGACY_STORAGE_KEY) ?? 'null');
        if (validState(incoming) && incoming.revision >= state.revision) state = incoming;
      } catch {}
      return clone(state);
    }
    function commit(next, data) {
      next.revision += 1;
      state = next;
      let durable = false;
      try {
        if (storage) {
          storage.setItem(STORAGE_KEY, JSON.stringify(next));
          durable = true;
        }
      } catch {}
      return {ok: true, durable, ...data};
    }
    const denied = () => ({ok: false, code: 'permission'});
    return Object.freeze({
      setRole(next) { if (ROLES.includes(next)) role = next; return role; },
      role: () => role,
      readRelease: () => synced().active,
      queue() { return role === 'observer' || role === 'manager' ? synced().queue : []; },
      submit(entry) {
        if (role !== 'observer') return denied();
        const next = synced();
        const error = checkEntry(entry, next);
        if (error) return {ok: false, code: error[0], field: error[1]};
        const id = 'OBS-' + String(next.serial + 1).padStart(3, '0');
        const row = makeRow(entry, next.active, id);
        if (M.validateRelease({...next.active, asOf: DATE, rows: [...next.active.rows, row]})) return {ok: false, code: 'invalid'};
        next.serial += 1;
        next.queue.push({row, condition: entry.condition, note: smallText(entry.note), stage: 'pending', submittedAt: now()});
        return commit(next, {id});
      },
      review(id, decision, reason = '') {
        if (role !== 'manager') return denied();
        const next = synced();
        const item = next.queue.find(record => record.row.id === id && ['pending', 'staged'].includes(record.stage));
        if (!item || !['approve', 'reject'].includes(decision) || (decision === 'approve' && item.stage !== 'pending')) return {ok: false, code: 'missing'};
        if (decision === 'approve' && item.condition !== 'normal') return {ok: false, code: 'exception'};
        if (decision === 'reject' && !['disrupted', 'mismatch', 'verify'].includes(reason)) return {ok: false, code: 'reason'};
        item.stage = decision === 'approve' ? 'staged' : 'rejected';
        item.reason = reason;
        item.reviewedAt = now();
        return commit(next, {id, stage: item.stage});
      },
      publish() {
        if (role !== 'manager') return denied();
        const next = synced();
        if (!next.queue.some(item => item.stage === 'staged')) return {ok: false, code: 'noDraft'};
        const release = candidate(next);
        if (M.validateRelease(release)) return {ok: false, code: 'invalid'};
        next.history.push(next.active);
        next.active = release;
        next.version += 1;
        for (const item of next.queue.filter(record => record.stage === 'staged')) {
          item.stage = 'published';
          item.release = release.id;
        }
        return commit(next, {release: release.id});
      },
      report(filters = {}) {
        if (role !== 'manager') return null;
        const current = synced();
        const staged = current.queue.filter(item => item.stage === 'staged').length;
        const isDraft = filters.dataset === 'draft' && staged > 0;
        const release = isDraft ? candidate(current) : current.active;
        return {release, active: current.active.id, isDraft, staged, pending: current.queue.filter(item => item.stage === 'pending').length,
          queue: current.queue, ...dashboard(release, filters)};
      },
      addFeedback(input) {
        if (!CASES.includes(input.caseId) || !['complete', 'blocked'].includes(input.result)) return {ok: false, code: 'feedback'};
        const next = synced();
        next.feedback.push({caseId: input.caseId, result: input.result, comment: smallText(input.comment),
          role, at: now(), release: next.active.id});
        return commit(next, {});
      },
      trackOutcome(plan) {
        if (role !== 'student' || !['boarded', 'missed'].includes(plan?.outcome)
          || !plan.savedAt || !plan.release || !plan.main?.id) return denied();
        const next = synced();
        const key = [plan.savedAt, plan.release, plan.main.id].join('|');
        next.outcomes[key] = {route: plan.main.id, release: plan.release, savedAt: plan.savedAt,
          result: plan.outcome, at: now(), scenario: Boolean(plan.scenario)};
        return commit(next, {});
      },
      feedback() {
        if (role !== 'manager') return null;
        const {feedback, outcomes} = synced();
        return {tests: feedback, outcomes: Object.values(outcomes)};
      },
    });
  }

  let storage;
  try { storage = globalThis.localStorage; } catch {}
  globalThis.B4UMISOps = Object.freeze({DATE, ALERT_RATE, STORAGE_KEY, CASES, EXAMPLES, store, office: store(storage)});
})();
