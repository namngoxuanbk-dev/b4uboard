(() => {
  'use strict';

  const DAY = 86400000;
  const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  function weekOf(value) {
    const date = new Date(value);
    const daysSinceMonday = (date.getUTCDay() + 6) % 7;
    return new Date(date.getTime() - daysSinceMonday * DAY).toISOString().slice(0, 10);
  }
  const CAMPUS = ['HCMUT', 'HCMUS', 'UEL', 'UIT', 'IU', 'USSH', 'UHS'];
  const GATES = ['front', 'back'];
  const DEFAULTS = Object.freeze({
    campus: 'HCMUT', gate: 'front', depart: '06:30', deadline: '07:00',
    budget: '10000', walk: '12', priority: 'default',
  });
  const BAND_RANK = Object.freeze({ onTime: 0, uncertain: 1, late: 2 });

  function minute(time) {
    if (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
    const [hour, min] = time.split(':').map(Number);
    return hour * 60 + min;
  }

  function riskLevel(share, known = true) {
    if (!known || share === null || !Number.isFinite(share)) return 'unknown';
    if (share < 0.10) return 'low';
    if (share < 0.30) return 'medium';
    return 'high';
  }

  function displayPercent(share) {
    if (share === null || !Number.isFinite(share)) return null;
    return Math.round(share * 100) + '%';
  }

  const baseTrips = [
    {id: 'R1', mode: 'bus', gate: 'front', fare: 0, walk: 5, duration: [20, 35], schedule: ['06:30', '06:45']},
    {id: 'R2', mode: 'bus', gate: 'back', fare: 0, walk: 9, duration: [24, 29], schedule: ['06:30', '06:45']},
    {id: 'ride', mode: 'ride', gate: null, fare: 32000, walk: 2, duration: [19, 24], schedule: null},
    {id: 'walk', mode: 'walk', gate: null, fare: 0, walk: 40, duration: [40, 45], schedule: null},
  ];

  // Canonical observation records: Chapter 4, Section 4.8, Table 4.4
  // Synthetic demo calendar dates map Day 1 -> 2026-11-23, Day 2 -> 2026-11-24
  // Bus A (Gate 1): 8/40 + 7/35 + 9/45 = 24/120 (20%, Medium)
  // Bus B (Gate 2): 2/28 + 2/30 + 1/26 = 5/84 (5.95%, displayed as 6%, Low)
  const sampleRows = [
    ['R1', 'front', '2026-11-23', '06:36', 40, 8],
    ['R1', 'front', '2026-11-23', '06:41', 35, 7],
    ['R1', 'front', '2026-11-24', '06:39', 45, 9],
    ['R2', 'back', '2026-11-23', '06:42', 28, 2],
    ['R2', 'back', '2026-11-24', '06:40', 30, 2],
    ['R2', 'back', '2026-11-24', '06:44', 26, 1],
  ].map(([route, gate, date, time, attempts, left], i) => ({
    id: 'O' + (i + 1), route, gate, date, time, attempts, left,
    direction: 'campus', dayType: 'teaching', service: 'sample-1', status: 'accepted',
  }));

  function fixture(name = 'base') {
    const variant = {base: 1, priority: 2, unknown: 3, expired: 4}[name] || 1;
    const trips = baseTrips.map(trip => ({
      ...trip,
      duration: [...trip.duration],
      schedule: trip.schedule ? [...trip.schedule] : null,
    }));
    if (variant === 2) trips[0].duration = [20, 27];
    // Variant 3 (Section 4.5, Variation 2): Bus B has only 2 observations from the same morning (Day 2)
    const rows = (variant === 3 ? sampleRows.filter(row => row.id !== 'O4') : sampleRows);
    const sources = {
      1: 'Chương 4 · Bảng 4.2 & Bảng 4.4',
      2: 'Mục 4.5 · Biến thể 1 (cùng kịp giờ, khác rủi ro)',
      3: 'Mục 4.5 · Biến thể 2 (Bus B thiếu quan sát)',
      4: 'Bảng 5.2 · Kiểm thử dữ liệu hết hạn',
    };
    return {
      id: 'MIS-0700-v' + variant,
      asOf: '2026-11-27',
      validThrough: variant === 4 ? '2026-11-30' : '2026-12-18',
      source: sources[variant],
      campus: 'HCMUT',
      service: 'sample-1',
      window: ['06:30', '06:45'],
      trips,
      rows: rows.map(row => ({...row})),
      teachingWeeks: ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'],
    };
  }

  function validateRelease(release) {
    if (!release || typeof release.id !== 'string' || !release.id
      || !isDate(release.asOf) || !isDate(release.validThrough) || release.validThrough < release.asOf
      || !CAMPUS.includes(release.campus) || !release.service || !release.source
      || !Array.isArray(release.window) || release.window.length !== 2
      || !Array.isArray(release.teachingWeeks) || !release.teachingWeeks.length
      || release.teachingWeeks.some((week, index) => !isDate(week) || weekOf(week) !== week
        || (index > 0 && week <= release.teachingWeeks[index - 1]))
      || !Array.isArray(release.trips) || !Array.isArray(release.rows)) return 'schema';
    const [start, end] = release.window.map(minute);
    if (start === null || end === null || start >= end) return 'window';
    const routes = new Map();
    for (const trip of release.trips) {
      if (!trip || typeof trip.id !== 'string' || routes.has(trip.id) || !['bus', 'ride', 'walk'].includes(trip.mode)
        || (trip.mode === 'bus' && !GATES.includes(trip.gate))
        || (trip.schedule !== null && trip.schedule !== undefined && (!Array.isArray(trip.schedule) || trip.schedule.length !== 2
          || trip.schedule.some(time => minute(time) === null) || trip.schedule[0] >= trip.schedule[1]))
        || (trip.fare !== null && (!Number.isInteger(trip.fare) || trip.fare < 0))
        || (trip.walk !== null && (!Number.isInteger(trip.walk) || trip.walk < 0))
        || (trip.duration !== null && (!Array.isArray(trip.duration) || trip.duration.length !== 2
          || trip.duration.some(value => !Number.isInteger(value) || value < 0) || trip.duration[0] > trip.duration[1]))) return 'trip';
      routes.set(trip.id, trip);
    }
    const ids = new Set();
    const departures = new Set();
    for (const row of release.rows) {
      const trip = row && routes.get(row.route);
      if (!trip || trip.mode !== 'bus' || row.gate !== trip.gate || !isDate(row.date) || row.date > release.asOf
        || typeof row.id !== 'string' || ids.has(row.id) || minute(row.time) === null
        || minute(row.time) < start || minute(row.time) >= end
        || !Number.isInteger(row.attempts) || row.attempts <= 0
        || !Number.isInteger(row.left) || row.left < 0 || row.left > row.attempts
        || !['accepted', 'disrupted', 'unresolved'].includes(row.status)) return 'row';
      const departure = [row.route, row.gate, row.direction, row.dayType, row.date, row.time].join('|');
      if (departures.has(departure)) return 'duplicate';
      ids.add(row.id);
      departures.add(departure);
    }
    return null;
  }

  function comparableRows(release, trip, boardingMinute, asOf = release.asOf) {
    const [start, end] = release.window.map(minute);
    if (asOf > release.validThrough || boardingMinute === null || boardingMinute < start || boardingMinute >= end) {
      return [];
    }
    const weeks = new Set(release.teachingWeeks.filter(week => week <= asOf).slice(-4));
    return release.rows.filter(row =>
      row.status === 'accepted' && row.route === trip.id && row.gate === trip.gate
      && row.direction === 'campus' && row.dayType === 'teaching' && row.service === release.service
      && minute(row.time) >= start && minute(row.time) < end
      && row.date <= asOf && weeks.has(weekOf(row.date)),
    );
  }

  function estimate(release, trip, boardingMinute, asOf = release.asOf) {
    const recent = comparableRows(release, trip, boardingMinute, asOf);
    const days = [...new Set(recent.map(row => row.date))].sort();
    const counts = recent.reduce((total, row) => [total[0] + row.attempts, total[1] + row.left], [0, 0]);
    const known = recent.length >= 3 && days.length >= 2 && counts[0] > 0;
    const share = known ? counts[1] / counts[0] : null;
    const level = riskLevel(share, known);
    return {
      known,
      attempts: counts[0],
      left: counts[1],
      departures: recent.length,
      days: days.length,
      first: days[0] || null,
      last: days.at(-1) || null,
      share,
      level,
      displayPct: displayPercent(share),
    };
  }

  const numeric = value => typeof value === 'number'
    ? Number.isSafeInteger(value) && value >= 0
    : typeof value === 'string' && /^\d{1,16}$/.test(value) && Number.isSafeInteger(Number(value));

  function validateRequest(request) {
    const fields = {};
    const depart = minute(request.depart);
    const deadline = minute(request.deadline);
    if (!CAMPUS.includes(request.campus)) fields.campus = 'required';
    if (!GATES.includes(request.gate)) fields.gate = 'required';
    if (depart === null) fields.depart = 'required';
    if (deadline === null) fields.deadline = 'required';
    if (!numeric(request.budget)) fields.budget = 'number';
    if (!numeric(request.walk)) fields.walk = 'number';
    if (depart !== null && deadline !== null && depart >= deadline) fields.depart = 'beforeClass';
    return fields;
  }

  const arrivalBand = (earliest, latest, deadline) =>
    latest <= deadline ? 'onTime' : earliest > deadline ? 'late' : 'uncertain';

  const compareNonRisk = (a, b) =>
    BAND_RANK[a.band] - BAND_RANK[b.band]
    || a.latest - b.latest
    || a.fare - b.fare
    || a.walk - b.walk
    || a.id.localeCompare(b.id);

  // Report Section 4.3: Rank bus options by (1) arrival class, (2) lower historical risk,
  // (3) earlier latest arrival, (4) lower fare, (5) shorter walk.
  const compareBus = (a, b) =>
    BAND_RANK[a.band] - BAND_RANK[b.band]
    || a.evidence.share - b.evidence.share
    || a.latest - b.latest
    || a.fare - b.fare
    || a.walk - b.walk
    || a.id.localeCompare(b.id);

  // Report Section 1.5 & 4.3 (FR4): Plan B must be an eligible backup on a different bus.
  function findPlanB(mainOption, rankedList) {
    if (!mainOption || !Array.isArray(rankedList)) return null;
    return rankedList.find(opt => opt && opt.eligible && opt.mode === 'bus' && opt.id !== mainOption.id) || null;
  }

  function compare(request, release, referenceRoute = '', asOf = release?.asOf) {
    const fields = validateRequest(request);
    if (Object.keys(fields).length) return {fields, ranked: [], planB: null, other: [], state: 'input'};
    if (!release) return {fields, ranked: [], planB: null, other: [], state: 'waiting'};
    if (request.campus !== release.campus || referenceRoute) {
      return {fields, ranked: [], planB: null, other: [], state: 'outside'};
    }

    const departure = minute(request.depart);
    const classTime = minute(request.deadline);
    const budgetLimit = Number(request.budget);
    const walkLimit = Number(request.walk);
    const verified = asOf <= release.validThrough;

    const options = release.trips.map(trip => {
      const reasons = [];
      const overBudget = Boolean(verified && trip.fare !== null && trip.fare > budgetLimit);
      const overWalk = Boolean(verified && trip.walk !== null && trip.walk > walkLimit);
      if (overBudget) reasons.push('overBudget');
      if (overWalk) reasons.push('overWalk');
      if (!verified) reasons.push('expired');
      else if (trip.fare === null || trip.walk === null || trip.duration === null
        || (trip.mode === 'bus' && !trip.schedule)) {
        reasons.push('unverified');
      }
      const earliest = trip.duration && verified ? departure + trip.duration[0] : null;
      const latest = trip.duration && verified ? departure + trip.duration[1] : null;
      const band = latest === null ? null : arrivalBand(earliest, latest, classTime);
      const evidence = trip.mode === 'bus'
        ? estimate(release, trip, trip.walk === null ? null : departure + trip.walk, asOf) : null;
      if (evidence && !evidence.known) reasons.push('unknown');
      const eligible = reasons.length === 0;
      return {
        ...trip,
        schedule: verified ? (trip.schedule || null) : null,
        earliest,
        latest,
        band,
        evidence,
        reasons,
        eligible,
        constraints: {fits: !overBudget && !overWalk, overBudget, overWalk},
        boardingRisk: trip.mode === 'bus'
          ? {applicable: true, ...evidence}
          : {applicable: false, known: false, share: null, level: 'notApplicable', displayPct: null},
        arrivalFeasibility: {earliest, latest, band, conditional: trip.mode === 'bus'},
      };
    });

    // Separate ranking for bus vs non-bus options, then cross-mode comparison by non-risk criteria (Section 4.3)
    const buses = options.filter(option => option.eligible && option.mode === 'bus').sort(compareBus);
    const nonBuses = options.filter(option => option.eligible && option.mode !== 'bus').sort(compareNonRisk);
    const ranked = [];
    let bi = 0, ni = 0;
    while (bi < buses.length && ni < nonBuses.length) {
      if (compareNonRisk(buses[bi], nonBuses[ni]) <= 0) ranked.push(buses[bi++]);
      else ranked.push(nonBuses[ni++]);
    }
    while (bi < buses.length) ranked.push(buses[bi++]);
    while (ni < nonBuses.length) ranked.push(nonBuses[ni++]);

    const planB = findPlanB(ranked[0], ranked);
    return {
      fields,
      ranked,
      planB,
      other: options.filter(option => !option.eligible),
      state: ranked.length ? 'ready' : 'empty',
    };
  }

  function releaseRepository(initial = fixture()) {
    if (validateRelease(initial)) throw new Error('Invalid packaged release');
    const copy = value => JSON.parse(JSON.stringify(value));
    let active = copy(initial);
    return Object.freeze({
      read: () => copy(active),
      publish(draft, role) {
        if (role !== 'reviewer') return {ok: false, code: 'approval', active: active.id};
        const fault = validateRelease(draft);
        if (fault) return {ok: false, code: fault, active: active.id};
        active = copy(draft);
        return {ok: true, active: active.id};
      },
    });
  }

  globalThis.B4UMISModel = Object.freeze({
    CAMPUS, GATES, DEFAULTS, minute, riskLevel, displayPercent, findPlanB,
    fixture, compare, estimate, comparableRows, validateRelease, releaseRepository,
  });
})();
