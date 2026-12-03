
(() => {
  'use strict';

  const M = window.B4UMISModel;
  const root = document.getElementById('bb-forecast');
  const legacy = window.B4UDecision;
  const main = root?.querySelector('.bbf-main');
  const homeBoard = root?.querySelector('#bboard-home .b4home-board');
  const decisionView = root?.querySelector('#b4u-decision');
  const forecastArt = root?.querySelector('.bbf-hero-photo');
  const legacyJourney = main?.querySelector('#bbx-journey');
  if (!M || !legacy || !main || !homeBoard || !decisionView || !legacyJourney) return;

  const requestKey = 'b4uboard-mis-request';
  const { office, DATE: demoDate } = window.B4UMISOps;
  const language = () => window.BBoardLocale?.getLanguage?.() || 'vi';
  const t = key => window.B4UMISCopy(key, language());
  const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
  const money = value => value === null ? t('unknown')
    : new Intl.NumberFormat(language()).format(value) + (language() === 'vi' ? ' đ' : ' VND');
  const clock = value => {
    const pad = number => String(number).padStart(2, '0');
    return pad(Math.floor(value / 60) % 24) + ':' + pad(value % 60) + (value >= 1440 ? ' +1' : '');
  };
  const arrivalRange = option => option.earliest === null
    ? t('unknown') : clock(option.earliest) + '–' + clock(option.latest);
  const shortGate = gate => gate ? t(gate) : '';
  const optionName = id => ({R1: 'Bus A', R2: 'Bus B', ride: t('ride'), walk: t('foot')}[id] || id);

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
  }

  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch { return false; }
  }

  const previousRequest = read(requestKey);
  const request = {...M.DEFAULTS, ...(previousRequest && typeof previousRequest === 'object' ? previousRequest : {})};
  let saved = office.plan();
  let referenceRoute = '';
  let selected = null;
  let lastView = '';
  let scenarioRelease = null;
  let archived = false;
  let writingJourney = false;
  const releaseForTrip = () => scenarioRelease || office.readRelease();
  const comparison = (release = releaseForTrip()) => M.compare(request, release, referenceRoute, demoDate);

  function mount(parent, name, className = '', before = null) {
    const panel = document.createElement('section');
    panel.id = name;
    panel.className = 'mis-area ' + className;
    panel.setAttribute('data-bbx-translated', '');
    panel.setAttribute('data-v231-localized', '');
    parent.insertBefore(panel, before);
    return panel;
  }

  const home = mount(homeBoard, 'mis-home');
  const studio = mount(decisionView, 'mis-studio');
  const forecast = mount(main, 'mis-forecast', 'mis-screen');
  const journey = mount(legacyJourney.parentElement, 'mis-journey', 'mis-screen', legacyJourney);
  const status = document.createElement('p');
  status.className = 'mis-toast';
  status.hidden = true;
  status.setAttribute('role', 'status');
  status.setAttribute('data-bbx-translated', '');
  status.setAttribute('data-v231-localized', '');
  main.append(status);

  const art = decisionView.querySelector('.v15-decision-heroart')?.src || '';
  const forecastBackground = forecastArt ? getComputedStyle(forecastArt).backgroundImage : '';
  let toastTimer;
  function announce(message) {
    clearTimeout(toastTimer);
    status.textContent = message;
    status.hidden = false;
    toastTimer = setTimeout(() => { status.hidden = true; }, 3500);
  }

  function hero(title, lead, kind) {
    return '<header class="mis-hero"><div class="mis-hero-copy"><p class="mis-kicker">' +
      e(t('practice')) + '</p><h1 tabindex="-1">' + e(t(title)) + '</h1><p>' + e(t(lead)) +
      '</p></div><div class="mis-hero-art mis-art-' + kind + '" aria-hidden="true">' +
      (kind === 'studio' && art ? '<img src="' + e(art) + '" alt="">' : '') + '</div></header>';
  }

  function field(name, values, value = request[name]) {
    const label = '<label class="mis-field"><span>' + e(t(name)) + '</span>';
    if (values) {
      return label + '<select name="' + name + '">' + values.map(([id, caption]) =>
        '<option value="' + e(id) + '"' + (id === value ? ' selected' : '') + '>' + e(caption) + '</option>',
      ).join('') + '</select><small data-error="' + name + '" hidden></small></label>';
    }
    const time = name === 'depart' || name === 'deadline';
    return label + '<input type="' + (time ? 'time' : 'number') + '" name="' + name + '" value="' + e(value) +
      '"' + (time ? '' : ' min="0" step="1" inputmode="numeric"') + ' required><small data-error="' +
      name + '" hidden></small></label>';
  }

  const campusChoices = () => M.CAMPUS.map(value => [value, value]);
  const gateChoices = () => M.GATES.map(value => [value, t(value)]);

  function button(action, label, value = '', type = '') {
    return '<button type="button" class="mis-button' + (type ? ' ' + type : '') +
      '" data-mis-action="' + action + '"' + (value ? ' data-mis-value="' + e(value) + '"' : '') +
      '>' + e(t(label)) + '</button>';
  }

  function evidence(summary, withPeriod = false) {
    if (!summary) return '';
    const prefix = summary.known
      ? '<strong>' + e(new Intl.NumberFormat(language(), {style: 'percent', maximumFractionDigits: 1}).format(summary.share)) +
        '</strong><span>' + e(t('known')) + '</span>'
      : '<strong>' + e(t('unknown')) + '</strong><span>' + e(t('noBoarding')) + '</span>';
    const count = summary.departures
      ? '<small>' + summary.left + '/' + summary.attempts + ' ' + e(t('sampleSize')) + ' · ' +
        summary.departures + ' ' + e(t('departures')) + ' · ' + summary.days + ' ' + e(t('days')) + '</small>' : '';
    const period = withPeriod && summary.first ? '<small>' + e(summary.first) + ' – ' + e(summary.last) + '</small>' : '';
    const coverage = summary.known ? '' : '<small class="mis-coverage">' + e(t('coverageMinimum')) + ' · ' +
      e(t('departures')) + ' <strong>' + Math.min(summary.departures, 3) + '/3</strong> · ' +
      e(t('days')) + ' <strong>' + Math.min(summary.days, 2) + '/2</strong></small>';
    return '<div class="mis-evidence' + (summary.known ? '' : ' is-unknown') + '">' + prefix + count + period + coverage + '</div>';
  }

  function trip(option, role, interactive = false) {
    const title = optionName(option.id);
    const badge = option.band ? '<span class="mis-arrival-tag" data-band="' + option.band + '">' +
      e(t(option.band)) + '</span>' : '';
    return '<article class="mis-trip" data-trip="' + e(option.id) + '" data-role="' + role + '">' +
      '<div class="mis-trip-role">' + e(t(role)) + '</div><h3>' + e(title) + '</h3>' +
      (option.gate ? '<p class="mis-gate">' + e(shortGate(option.gate)) + '</p>' : '') +
      '<dl class="mis-trip-facts"><div class="mis-time"><dt>' + e(t(option.mode === 'bus' ? 'arrival' : 'arrivalAny')) +
      '</dt><dd>' + e(arrivalRange(option)) + '</dd></div><div><dt>' + e(t('fare')) + '</dt><dd>' + e(money(option.fare)) +
      '</dd></div><div><dt>' + e(t('walkLabel')) + '</dt><dd>' + e(option.walk === null ? t('unknown') : option.walk + ' ' + t('min')) +
      '</dd></div></dl>' + badge + evidence(option.evidence, true) +
      (interactive ? button('choose', 'choose', option.id, 'is-subtle') : '') + '</article>';
  }

  function order(result) {
    const first = result.ranked.find(option => option.id === selected) || result.ranked[0];
    return first ? [first, ...result.ranked.filter(option => option.id !== first.id)] : [];
  }

  function decisionInsight(first, backup, ranked, release) {
    const isRecommendation = first.id === ranked[0].id;
    const alternative = ranked[1];
    let reason = 'whyOther';
    if (!isRecommendation) reason = 'whySelected';
    else if (alternative && first.band !== alternative.band) reason = 'whyBand';
    else if (first.evidence && alternative?.evidence && first.evidence.share < alternative.evidence.share) reason = 'whyEvidence';
    else if (alternative && first.latest < alternative.latest) reason = 'whyTime';
    const buffer = M.minute(request.deadline) - first.latest;
    return '<aside class="mis-insight"><div class="mis-insight-heading"><strong>' + e(t('decisionReason')) +
      '</strong><span>' + e(release.id) + '</span></div><p class="mis-insight-body">' + e(t(reason)) +
      '</p><div class="mis-insight-meta"><span>' + e(t(buffer < 0 ? 'timeOver' : 'timeBuffer')) +
      ': <strong>' + e(Math.abs(buffer) + ' ' + t('min')) + '</strong></span>' +
      (!backup ? '<span>' + e(t('noBusBackup')) + '</span>' : '') + '</div></aside>';
  }

  function releaseInfo(release) {
    return '<p class="mis-release"><strong>' + e(t('snapshot')) + '</strong> ' + e(release.id) +
      '<span>' + e(t('campus')) + ' ' + e(release.campus) + '</span><span>' +
      e(t('current')) + ' ' + e(release.asOf) + '</span><span>' +
      e(t('validTo')) + ' ' + e(release.validThrough) + '</span><span>' +
      e(t('source')) + ' · ' + e(release.source) + '</span></p>';
  }

  function releaseFooter(release) {
    if (!release) return '';
    const label = '<p class="mis-note">' + e(t(scenarioRelease ? 'caseMode' : 'liveMode')) + '</p>';
    return label + releaseInfo(release) +
      (!office.connected() ? '<p class="mis-note">' + e(t('dbCached')) + '</p>' : '') +
      (scenarioRelease ? '<div class="mis-actions">' + button('live', 'useLive') + '</div>' : '');
  }

  function updateHome() {
    const target = home.querySelector('.mis-home-summary');
    const output = comparison();
    if (!target) return;
    const top = output.ranked[0];
    target.innerHTML = '<div class="mis-kicker">' + e(t(scenarioRelease ? 'sample' : 'liveMode')) + '</div>' +
      (top ? '<h2>' + e(optionName(top.id)) + ' <small>' + e(shortGate(top.gate)) + '</small></h2>' +
        '<p>' + e(arrivalRange(top)) + ' · ' + e(t(top.band)) + '</p>' : '<p>' + e(t(output.state === 'input' ? 'formError' : output.state)) + '</p>') +
      (scenarioRelease ? releaseInfo(scenarioRelease) : '');
  }

  function renderHome() {
    home.innerHTML = '<form id="mis-home-form" class="mis-panel" novalidate><h2>' + e(t('plan')) +
      '</h2><div class="mis-fields">' + field('campus', campusChoices()) + field('gate', gateChoices()) +
      field('deadline') + '</div><div class="mis-actions"><button class="mis-button is-primary" type="submit">' +
      e(t('compare')) + '</button>' + button('case', 'sample', 'base', 'is-subtle') +
      button('go', 'chainEntry', 'operations', 'is-subtle') + '</div></form>' +
      '<div class="mis-panel mis-home-summary"></div>';
    updateHome();
  }

  function renderStudio() {
    studio.innerHTML = hero('studio', 'formIntro', 'studio') +
      '<div class="mis-studio-grid"><form id="mis-trip-form" class="mis-panel" novalidate><h2>' + e(t('plan')) + '</h2>' +
      '<div class="mis-fields">' + field('campus', campusChoices()) + field('gate', gateChoices()) +
      field('depart') + field('deadline') + field('budget') + field('walk') +
      '</div><button class="mis-button is-primary mis-submit" type="submit">' + e(t('compare')) + '</button>' +
      '<details class="mis-details"><summary>' + e(t('variants')) + '</summary><div class="mis-test-actions">' +
      button('case', 'sample', 'base') + button('case', 'sameArrival', 'priority') + button('case', 'missingBusB', 'unknown') +
      button('case', 'expired', 'expired') +
      '</div></details></form><div class="mis-results" id="mis-results" tabindex="-1" aria-live="polite"></div></div>';
    updateResults();
  }

  function updateResults() {
    const target = document.getElementById('mis-results');
    if (!target) return;
    const release = releaseForTrip();
    const result = comparison(release);
    const plans = order(result);
    const first = plans[0];
    const backup = M.findPlanB(first, result.ranked);
    const additional = plans.filter(option => option !== first && option !== backup);
    const reasons = result.other.map(option => {
      const text = option.reasons.map(code => code === 'unknown' ? t('unknown') + ' · ' + t('noBoarding') : t(code)).join(' · ');
      const schedule = option.evidence && !option.evidence.known && option.schedule
        ? '<small>' + e(t('reference')) + ' · ' + e(shortGate(option.gate)) + ' · ' + e(option.schedule.join('–')) + '</small>' : '';
      const arrival = schedule && option.earliest !== null
        ? '<small>' + e(t('arrival')) + ' · ' + e(arrivalRange(option)) + '</small>' : '';
      return '<li data-excluded="' + e(option.id) + '"><div><strong>' + e(optionName(option.id)) +
        '</strong>' + schedule + arrival + '</div><span>' + e(text) + '</span></li>';
    }).join('');
    const error = result.state !== 'ready'
      ? '<p class="mis-alert" role="status">' + e(t(result.state === 'input' ? 'formError' : result.state)) +
        (referenceRoute ? ' · ' + e(referenceRoute) : '') + '</p>' : '';
    const remaining = additional.length
      ? '<details class="mis-details"><summary>' + e(t('remaining')) + '</summary><div class="mis-options">' +
        additional.map(option => trip(option, 'additional', true)).join('') + '</div></details>' : '';
    target.innerHTML = '<h2>' + e(t('results')) + '</h2>' + error + (first ?
      '<div class="mis-options">' + trip(first, 'main') + (backup ? trip(backup, 'planB', true) : '') + '</div>' +
      (window.B4UCampusMotion?.arrivalTimeline(first, backup, request.deadline, optionName) || '') +
      decisionInsight(first, backup, result.ranked, release) +
      '<div class="mis-actions">' + button('save', 'save', '', 'is-primary') + button('go', 'forecast', 'forecast', 'is-subtle') +
      '</div>' + remaining : '') +
      (reasons ? '<section class="mis-panel mis-exclusions"><h3>' + e(t('other')) + '</h3><ul>' + reasons + '</ul></section>' : '') +
      (result.state === 'outside' ? '<div class="mis-actions">' + button('case', 'sample', 'base', 'is-primary') +
        button('go', 'routes', 'routes') + '</div>' : '') +
      (result.state === 'empty' ? '<div class="mis-actions">' + button('go', 'home', 'home', 'is-subtle') + '</div>' : '') +
      (result.state === 'waiting' ? button('go', 'journey', 'journey', 'is-primary') : '') +
      releaseFooter(release);

    const form = studio.querySelector('form');
    for (const input of form.elements) {
      const diagnostic = form.querySelector('[data-error="' + input.name + '"]');
      if (!diagnostic) continue;
      const fault = result.fields[input.name];
      diagnostic.hidden = !fault;
      diagnostic.textContent = fault ? t(fault) : '';
      diagnostic.id = 'mis-field-error-' + input.name;
      if (fault) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', diagnostic.id);
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    }
  }

  function renderForecast() {
    const release = releaseForTrip();
    const cards = release ? release.trips.filter(option => option.mode === 'bus').map(option =>
      '<article class="mis-panel mis-observation" data-route="' + e(option.id) + '"><span class="mis-kicker">' +
        e(shortGate(option.gate)) + ' · ' + e(release.window.join('–')) + '</span><h2>' + e(optionName(option.id)) +
        '</h2>' + evidence(M.estimate(release, option, M.minute(release.window[0]), demoDate), true) + '</article>',
    ).join('') : '<p class="mis-alert">' + e(t('waiting')) + '</p>';
    forecast.innerHTML = hero('forecast', 'forecastIntro', 'forecast') + '<div class="mis-options">' + cards + '</div>' +
      '<div class="mis-actions">' + button('go', 'compare', 'decision', 'is-primary') + '</div>' +
      releaseFooter(release);
    const panelArt = forecast.querySelector('.mis-art-forecast');
    if (forecastBackground && forecastBackground !== 'none') panelArt.style.backgroundImage = forecastBackground;
  }

  function renderJourney() {
    let content;
    if (saved) {
      const date = new Date(saved.savedAt);
      const savedAt = Number.isNaN(date.getTime()) ? saved.savedAt : new Intl.DateTimeFormat(language(), {
        dateStyle: 'medium', timeStyle: 'short',
      }).format(date);
      content = '<div class="mis-options">' + trip(saved.main, 'main') + (saved.planB ? trip(saved.planB, 'planB') : '') +
        '</div><div class="mis-panel mis-saved-meta"><dl><div><dt>' + e(t('savedAt')) + '</dt><dd>' + e(savedAt) +
        '</dd></div><div><dt>' + e(t('snapshot')) + '</dt><dd>' + e(saved.release) +
        '</dd></div><div><dt>' + e(t('campus')) + '</dt><dd>' + e(saved.request.campus) +
        '</dd></div><div><dt>' + e(t('gate')) + '</dt><dd>' + e(shortGate(saved.request.gate)) +
        '</dd></div><div><dt>' + e(t('depart')) + '</dt><dd>' + e(saved.request.depart) +
        '</dd></div><div><dt>' + e(t('deadline')) + '</dt><dd>' + e(saved.request.deadline) +
        '</dd></div><div><dt>' + e(t('budget')) + '</dt><dd>' + e(money(Number(saved.request.budget))) +
        '</dd></div><div><dt>' + e(t('walk')) + '</dt><dd>' + e(saved.request.walk) + '</dd></div></dl></div>' +
        '<div class="mis-actions">' + button('recheck', 'newData', '', 'is-primary') + button('delete', 'delete', '', 'is-subtle') + '</div>' +
        (saved.main.mode === 'bus' ? '<div class="mis-panel mis-outcome"><h2>' + e(t('resultReport')) + '</h2>' +
          (saved.outcome ? '<p role="status">' + e(t(saved.outcome)) + '</p>' :
            '<div class="mis-actions">' + button('outcome', 'boarded', 'boarded') + button('outcome', 'missed', 'missed') + '</div>') +
          '</div>' : '');
    } else content = '<div class="mis-panel mis-empty"><h2>' + e(t('noJourney')) + '</h2>' +
      button('go', 'compare', 'decision', 'is-primary') + '</div>';
    journey.innerHTML = hero('journey', 'journeyIntro', 'journey') + content +
      (saved ? '<p class="mis-note">' + e(t(office.connected() ? 'dbJourney' : 'dbCached')) + '</p>' : '') +
      (legacy.getSaved?.() ? '<div class="mis-actions">' + button('archive', 'legacy', '', 'is-subtle') + '</div>' : '');
  }

  function render(view = root.dataset.view) {
    if (view === 'home') renderHome();
    else if (view === 'decision') renderStudio();
    else if (view === 'forecast') renderForecast();
    else if (view === 'journey') renderJourney();
    else if (view === 'routes') {
      let note = root.querySelector('#mis-catalogue-scope');
      if (!note) {
        note = document.createElement('p');
        note.id = 'mis-catalogue-scope';
        note.className = 'mis-catalogue-scope';
        note.setAttribute('data-bbx-translated', '');
        root.querySelector('#bbx-routes')?.prepend(note);
      }
      note.textContent = t('scope');
    }
  }

  function go(view) {
    if (view === 'decision') legacy.open();
    else window.BBoardIntegrated.show(view);
    if (view !== lastView) {
      status.hidden = true;
      archived = false;
      root.removeAttribute('data-mis-archive');
    }
    lastView = view;
    render(view);
    refreshStudent(view);
  }

  async function refreshStudent(view) {
    if (!['home', 'decision', 'forecast', 'journey'].includes(view)) return;
    const previousRelease = office.readRelease()?.id;
    const previousConnection = office.connected();
    const previousJourney = saved;
    await office.refresh('student');
    saved = office.plan();
    if (root.dataset.view !== view) return;
    const releaseChanged = !scenarioRelease && previousRelease !== office.readRelease()?.id;
    const connectionChanged = previousConnection !== office.connected();
    if (view === 'journey') {
      if (connectionChanged || previousJourney?.id !== saved?.id || previousJourney?.outcome !== saved?.outcome) renderJourney();
    } else if (releaseChanged || connectionChanged) {
      if (view === 'decision') updateResults();
      else if (view === 'home') updateHome();
      else renderForecast();
    }
  }

  function openStudent(view, scenario) {
    office.setRole('student');
    if (view !== 'journey') {
      scenarioRelease = office.scenario(scenario);
      Object.assign(request, M.DEFAULTS);
      referenceRoute = '';
      selected = null;
    }
    go(view);
  }

  window.B4UMISStudent = Object.freeze({open: openStudent, readRelease: releaseForTrip});

  const originalContext = legacy.setContext;
  legacy.setContext = function (patch) {
    originalContext.call(legacy, patch);
    if (M.CAMPUS.includes(patch?.campus) && patch.campus !== request.campus) {
      request.campus = patch.campus;
      referenceRoute = '';
      selected = null;
      if (root.dataset.view === 'home') renderHome();
    }
  };

  legacy.planFrom = patch => {
    if (M.CAMPUS.includes(patch?.campus)) request.campus = patch.campus;
    if (patch.stop) request.gate = /back|sau/i.test(patch.stop) ? 'back' : 'front';
    if (M.minute(patch.time) !== null) request.deadline = patch.time;
    referenceRoute = patch.routeId ? String(patch.routeId) : '';
    selected = null;
    go('decision');
    return {accepted: true, routeId: patch.routeId || null, saved: false};
  };

  function receive(form) {
    for (const [key, value] of new FormData(form)) request[key] = value;
    selected = null;
    if (form === home.querySelector('form')) referenceRoute = '';
    if (!Object.keys(comparison().fields).length) write(requestKey, request);
  }

  main.addEventListener('change', event => {
    const form = event.target.form;
    if (!form || !['mis-trip-form', 'mis-home-form'].includes(form.id)) return;
    receive(form);
    if (form.id === 'mis-trip-form') updateResults();
    else updateHome();
  });
  main.addEventListener('submit', event => {
    const form = event.target;
    if (!['mis-home-form', 'mis-trip-form'].includes(form.id)) return;
    event.preventDefault();
    receive(form);
    if (form.id === 'mis-home-form') go('decision');
    else updateResults();
    const invalid = studio.querySelector('[aria-invalid="true"]');
    if (invalid) invalid.focus();
    else document.getElementById('mis-results')?.focus({preventScroll: true});
  });

  async function changeJourney(control, mutate) {
    if (writingJourney) return false;
    writingJourney = true;
    control.disabled = true;
    try {
      const result = await mutate();
      saved = office.plan();
      if (result.ok) return true;
      if (root.dataset.view === 'journey') renderJourney();
      else if (root.dataset.view === 'decision') updateResults();
      announce(t(result.code === 'stale' ? 'dbStale' :
        ['network', 'database', 'session'].includes(result.code) ? 'dbUnavailable' : 'dbInvalid'));
      return false;
    } finally {
      writingJourney = false;
      control.disabled = false;
    }
  }

  main.addEventListener('click', async event => {
    const control = event.target.closest('[data-mis-action]');
    if (!control) return;
    const {misAction: action, misValue: value} = control.dataset;
    if (action === 'go') go(value);
    if (action === 'case') openStudent('decision', value);
    if (action === 'live') {
      scenarioRelease = null;
      selected = null;
      render();
      refreshStudent(root.dataset.view);
    }
    if (action === 'choose') { selected = value; updateResults(); }
    if (action === 'save') {
      const release = releaseForTrip();
      const [choice] = order(comparison(release));
      if (!choice) return;
      const entry = {choice: choice.id, request: {...request}, release: release.id, scenario: Boolean(scenarioRelease)};
      if (await changeJourney(control, () => office.saveJourney(entry))) {
        if (root.dataset.view === 'decision') go('journey');
        announce(t('saved'));
      }
    }
    if (action === 'recheck' && saved) {
      scenarioRelease = null;
      Object.assign(request, saved.request);
      selected = null;
      referenceRoute = '';
      go('decision');
    }
    if (action === 'delete' && saved && window.confirm(t('sureDelete'))) {
      const id = saved.id;
      if (await changeJourney(control, () => office.deleteJourney(id))) renderJourney();
    }
    if (action === 'outcome' && saved && ['boarded', 'missed'].includes(value)) {
      const id = saved.id;
      if (await changeJourney(control, () => office.trackOutcome(id, value))) renderJourney();
    }
    if (action === 'archive') {
      archived = !archived;
      root.toggleAttribute('data-mis-archive', archived);
    }
  });

  const observer = new MutationObserver(() => {
    if (root.dataset.view === lastView) return;
    status.hidden = true;
    archived = false;
    root.removeAttribute('data-mis-archive');
    lastView = root.dataset.view;
    render(lastView);
    refreshStudent(lastView);
  });
  observer.observe(root, {attributes: true, attributeFilter: ['data-view']});
  document.addEventListener('bboard:language', () => render());
  window.addEventListener('online', () => refreshStudent(root.dataset.view));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshStudent(root.dataset.view);
  });
  root.setAttribute('data-mis-ready', '');
  render();
})();
