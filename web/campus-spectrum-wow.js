(() => {
  'use strict';
  if (window.__B4U_SPECTRUM_WOW__) return;
  window.__B4U_SPECTRUM_WOW__ = true;

  const getLang = () => window.BBoardLocale?.getLanguage?.() || 'vi';
  const isVI = () => getLang() === 'vi';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  const CAMPUS_ETA = {
    HCMUT: { vi: '~24–29 phút · 2 cổng', en: '~24–29 min · 2 gates' },
    HCMUS: { vi: '~20–26 phút · Tuyến 170/53', en: '~20–26 min · Route 170/53' },
    UIT:   { vi: '~15–22 phút · Cổng trước', en: '~15–22 min · Front Gate' },
    UEL:   { vi: '~18–25 phút · Cổng trước', en: '~18–25 min · Front Gate' },
    IU:    { vi: '~14–20 phút · Nội khu', en: '~14–20 min · Campus loop' },
    USSH:  { vi: '~22–30 phút · Tuyến 99', en: '~22–30 min · Route 99' },
    UHS:   { vi: '~18–24 phút · Tuyến 8/53', en: '~18–24 min · Route 8/53' },
  };

  /* --------------------------------------------------------------------------
     0. SQLITE LIVE DETECTION & CELEBRATION SPARKLES
     -------------------------------------------------------------------------- */
  function isSQLiteLive() {
    try {
      const o = window.B4UMISOps?.office;
      return Boolean(o && typeof o.connected === 'function' && o.connected());
    } catch { return false; }
  }

  function sparkleBurst(x, y) {
    if (reduceMotion() || !document.body) return;
    let layer = document.querySelector('.sw-sparkle-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'sw-sparkle-layer';
      layer.setAttribute('aria-hidden', 'true');
      document.body.append(layer);
    }
    const colors = ['#38bdf8', '#34d399', '#fbbf24', '#818cf8', '#f472b6'];
    const cx = Number.isFinite(x) ? x : window.innerWidth * 0.55;
    const cy = Number.isFinite(y) ? y : window.innerHeight * 0.42;
    for (let i = 0; i < 20; i++) {
      const dot = document.createElement('i');
      dot.className = 'sw-spark';
      const angle = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.35;
      const dist = 48 + Math.random() * 76;
      dot.style.left = cx + 'px';
      dot.style.top = cy + 'px';
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty('--tx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      dot.style.setProperty('--ty', (Math.sin(angle) * dist - 18).toFixed(1) + 'px');
      dot.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 320) + 'deg');
      layer.append(dot);
      setTimeout(() => dot.remove(), 760);
    }
  }

  /* --------------------------------------------------------------------------
     1. UPGRADE arrivalTimeline WITH MARGIN PILLS & DEADLINE PIN
     -------------------------------------------------------------------------- */
  const minutes = time => {
    const m = /^(\d\d):(\d\d)$/.exec(String(time || ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const clock = n => String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' +
    String(n % 60).padStart(2, '0') + (n >= 1440 ? ' +1' : '');

  const tLabels = {
    vi: ['Giờ đến dự kiến', 'Vào lớp', 'Trước giờ', 'Sau giờ'],
    en: ['Estimated arrival', 'Class starts', 'Before class', 'After class'],
    ja: ['到着予定時刻', '授業開始', '開始前', '開始後'],
    'zh-CN': ['预计到达', '开始上课', '上课前', '上课后'],
    ko: ['예상 도착', '수업 시작', '시작 전', '시작 후'],
  };
  const enhancedTimeline = (first, backup, classTime, name) => {
    const deadline = minutes(classTime);
    const trips = backup ? [first, backup] : [first];
    if (!first || deadline === null ||
      trips.some(tr => !Number.isFinite(tr?.earliest) || !Number.isFinite(tr?.latest))) return '';
    const low = Math.min(...trips.map(x => x.earliest), deadline) - 3;
    const high = Math.max(...trips.map(x => x.latest), deadline) + 3;
    const pos = val => ((val - low) * 100 / Math.max(1, high - low)).toFixed(2) + '%';
    const [title, classStart, before, after] = tLabels[getLang()] || tLabels.en;
    const vi = isVI();
    const rows = trips.map(tr => {
      const start = pos(tr.earliest);
      const width = Math.max(3, ((tr.latest - tr.earliest) * 100 / Math.max(1, high - low))).toFixed(2) + '%';
      const range = clock(tr.earliest) + '–' + clock(tr.latest);
      let chipCls = 'is-safe', chipTxt = '';
      if (tr.latest <= deadline) {
        const minEarly = deadline - tr.latest;
        const maxEarly = deadline - tr.earliest;
        chipCls = 'is-safe';
        chipTxt = vi
          ? (minEarly === maxEarly ? `Sớm ${minEarly} phút` : `Sớm ${minEarly}–${maxEarly} phút`)
          : (minEarly === maxEarly ? `${minEarly}m early` : `${minEarly}–${maxEarly}m early`);
      } else if (tr.earliest <= deadline) {
        const riskLate = tr.latest - deadline;
        chipCls = 'is-risk';
        chipTxt = vi ? `Có thể trễ ${riskLate} phút` : `Up to ${riskLate}m late`;
      } else {
        const lateBy = tr.earliest - deadline;
        chipCls = 'is-late';
        chipTxt = vi ? `Trễ ≥${lateBy} phút` : `Late ≥${lateBy}m`;
      }
      return '<div class="campus-time-row"><div class="campus-time-name"><strong>' + esc(name(tr.id)) +
        '</strong><span>' + esc(range) + '</span></div><div class="campus-time-run" aria-hidden="true">' +
        '<i class="campus-time-window" style="--arrival-start:' + start + ';--arrival-width:' + width + '"></i></div>' +
        '<span class="sw-margin-chip ' + chipCls + '">' + esc(chipTxt) + '</span></div>';
    }).join('');
    return '<figure class="campus-time" style="--deadline:' + pos(deadline) + '"><figcaption><strong>' +
      esc(title) + '</strong><span class="campus-time-deadline">' + esc(classStart + ' ' + clock(deadline)) +
      '</span></figcaption>' + rows + '<div class="campus-time-axis" aria-hidden="true"><span>' +
      esc(before) + '</span><span>' + esc(after) + '</span></div></figure>';
  };
  try {
    window.B4UCampusMotion = Object.freeze({ arrivalTimeline: enhancedTimeline });
  } catch {}

  /* --------------------------------------------------------------------------
     2. HELPER: READ LIVE MIS RELEASE & GATE STATS (ASYNC-BACKEND SAFE)
     -------------------------------------------------------------------------- */
  function getLiveRelease() {
    try {
      const M = window.B4UMISModel;
      const ops = window.B4UMISOps?.office;
      if (ops && typeof ops.readRelease === 'function') {
        const r = ops.readRelease();
        if (r) return r;
      }
      if (M && typeof M.fixture === 'function') return M.fixture('base');
    } catch {}
    return null;
  }

  function getDisplayedRelease() {
    const student = window.B4UMISStudent;
    return student ? student.readRelease() : getLiveRelease();
  }

  function getBusStats(release, leaveMinute = null) {
    const M = window.B4UMISModel;
    if (!release || !M) return [];
    const dt = window.B4UMISOps?.DATE || release.asOf;
    return (release.trips || []).filter(o => o.mode === 'bus').map(o => {
      const est = M.estimate(release, o, leaveMinute === null ? M.minute(release.window[0]) : leaveMinute + o.walk, dt);
      return { trip: o, est };
    });
  }

  /* --------------------------------------------------------------------------
     3. CAMPUS SKY & MOOD THEME SWITCHER (TOPBAR)
     -------------------------------------------------------------------------- */
  const THEMES = [
    { id: 'morning', vi: 'Bình minh', en: 'Morning' },
    { id: 'sunset',  vi: 'Hoàng hôn', en: 'Sunset' },
    { id: 'midnight', vi: 'Đêm ĐHQG', en: 'Midnight' },
  ];
  const THEME_KEY = 'b4u-campus-atmosphere';
  let currentTheme = 'morning';
  try {
    const savedT = localStorage.getItem(THEME_KEY);
    if (THEMES.some(x => x.id === savedT)) currentTheme = savedT;
  } catch {}

  function applyTheme(id) {
    currentTheme = id;
    if ((document.documentElement.dataset.swTheme || 'morning') !== id) {
      if (id === 'morning') delete document.documentElement.dataset.swTheme;
      else document.documentElement.dataset.swTheme = id;
      document.dispatchEvent(new Event('b4u:theme'));
    }
    const btn = document.querySelector('#bb-forecast .sw-theme-btn');
    if (btn) {
      const spec = THEMES.find(x => x.id === id) || THEMES[0];
      const lbl = btn.querySelector('.sw-theme-label');
      setText(lbl, isVI() ? spec.vi : spec.en);
      btn.setAttribute('aria-label', (isVI() ? 'Đổi không gian hiển thị: ' : 'Switch atmosphere: ') + (isVI() ? spec.vi : spec.en));
    }
  }

  function mountThemeSwitcher() {
    const tools = document.querySelector('#bb-forecast .bbf-topbar .bbf-tools');
    if (!tools) return;
    let btn = tools.querySelector('.sw-theme-btn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sw-theme-btn';
      btn.innerHTML = '<span class="sw-theme-orb" aria-hidden="true"></span><span class="sw-theme-label"></span>';
      btn.addEventListener('click', () => {
        const idx = THEMES.findIndex(x => x.id === currentTheme);
        const next = THEMES[(idx + 1) % THEMES.length];
        applyTheme(next.id);
        try { localStorage.setItem(THEME_KEY, next.id); } catch {}
      });
      tools.prepend(btn);
    }
    applyTheme(currentTheme);
  }

  /* --------------------------------------------------------------------------
     4. LOGIN NETWORK PULSE & LIVE ETA BADGE
     -------------------------------------------------------------------------- */
  function enhanceLoginNetwork() {
    const net = document.querySelector('#bbl .bbl-network');
    if (!net) return;
    const syncActive = () => {
      const activeNode = net.querySelector('.bbl-node[aria-pressed="true"]');
      const code = activeNode?.dataset?.bblDestination || 'HCMUT';
      net.querySelectorAll('.bbl-paths path').forEach(p => {
        p.classList.toggle('is-active-path', p.dataset.bblPath === code);
      });
      const footerLeft = net.querySelector('.bbl-mapfooter > span:first-child');
      if (footerLeft) {
        let eta = footerLeft.querySelector('.sw-net-eta');
        if (!eta) {
          eta = document.createElement('span');
          eta.className = 'sw-net-eta';
          footerLeft.append(eta);
        }
        const info = CAMPUS_ETA[code] || CAMPUS_ETA.HCMUT;
        setText(eta, isVI() ? info.vi : info.en);
      }
    };
    if (!net.dataset.swBound) {
      net.dataset.swBound = '1';
      net.addEventListener('click', e => {
        if (e.target.closest('.bbl-node[data-bbl-destination]')) setTimeout(syncActive, 30);
      });
    }
    syncActive();
  }

  /* --------------------------------------------------------------------------
     5. SIDEBAR LIVE RELEASE / SQLITE BADGE & CAPTION LOCALIZATION
     -------------------------------------------------------------------------- */
  function enhanceSidebar() {
    const art = document.querySelector('#bbx-main-sidebar .spectrum-sidebar-art');
    if (!art) return;
    const cap = art.querySelector('.spectrum-sidebar-caption');
    if (cap) {
      const l = getLang();
      const tagline = l === 'vi' ? 'Biết trước<br>khi lên xe.'
        : l === 'ja' ? '乗る前に<br>混雑を知る。'
        : l === 'zh-CN' ? '上车前<br>心中有数。'
        : l === 'ko' ? '탑승 전에<br>미리 확인.'
        : 'Know before<br>you board.';
      const expected = '<small>B4UBOARD</small>' + tagline;
      if (cap.innerHTML !== expected) cap.innerHTML = expected;
    }
    let badge = art.querySelector('.sw-sidebar-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'sw-sidebar-badge';
      badge.innerHTML = '<i></i><span></span>';
      art.append(badge);
    }
    const rel = getLiveRelease();
    const stats = getBusStats(rel);
    const hasAlert = stats.some(s => s.est?.known && s.est.share >= 0.15 && s.trip.id === 'R2');
    badge.classList.toggle('is-alert', hasAlert);
    const modeTag = isSQLiteLive() ? 'SQLite' : (isVI() ? 'Demo' : 'Local');
    const suffix = hasAlert ? (isVI() ? 'Cảnh báo C2' : 'Gate 2 alert') : modeTag;
    const label = rel ? `${rel.id} · ${suffix}` : 'MIS-0700-v1';
    const sp = badge.querySelector('span');
    if (sp && sp.textContent !== label) sp.textContent = label;
  }

  /* --------------------------------------------------------------------------
     6. SMART TOPBAR COMMAND SEARCH POPOVER
     -------------------------------------------------------------------------- */
  function enhanceTopSearch() {
    const searchWrap = document.querySelector('#bb-forecast .bbf-topbar .bbf-search');
    const input = searchWrap?.querySelector('input');
    if (!searchWrap || !input || searchWrap.dataset.swSearch) return;
    searchWrap.dataset.swSearch = '1';

    const hint = document.createElement('span');
    hint.className = 'sw-kbd-hint';
    hint.textContent = '/';
    searchWrap.append(hint);

    const pop = document.createElement('div');
    pop.className = 'sw-search-pop';
    pop.hidden = true;
    pop.setAttribute('role', 'listbox');
    searchWrap.append(pop);

    const getItems = () => {
      const vi = isVI();
      return [
        { group: vi ? 'Thao tác nhanh' : 'Quick actions', title: vi ? 'Chạy ca mẫu 07:00 → HCMUT' : 'Run 07:00 HCMUT demo', sub: vi ? 'So sánh giờ đến và số liệu lên xe' : 'Compare arrival and observed boarding', tag: '07:00', run: () => window.B4UMISStudent?.open('decision', 'base') },
        { group: vi ? 'Thao tác nhanh' : 'Quick actions', title: vi ? 'Dự báo lên xe (2 cổng KTX B)' : 'Boarding Forecast (2 gates)', sub: vi ? 'Radar áp lực lên xe theo khung giờ' : 'Gate pressure radar by window', tag: vi ? 'Dự báo' : 'Forecast', run: () => document.querySelector('#bbx-main-sidebar .bbf-nav [data-nav="forecast"]')?.click() },
        { group: vi ? 'Thao tác nhanh' : 'Quick actions', title: vi ? 'Vận hành MIS · Value Chain' : 'MIS Operations · Value Chain', sub: vi ? 'Nhập ca cảnh báo 32/40 & phát hành MIS-PILOT-v2' : 'Submit alert 32/40 & publish MIS-PILOT-v2', tag: 'MIS', run: () => document.querySelector('#bbx-main-sidebar .bbf-nav [data-nav="operations"]')?.click() },
        { group: vi ? 'Thao tác nhanh' : 'Quick actions', title: vi ? 'Hành trình của tôi' : 'My Journey', sub: vi ? 'Mở vé điện tử & phương án dự phòng Plan B' : 'Open digital boarding pass & Plan B', tag: vi ? 'Vé' : 'Pass', run: () => document.querySelector('#bbx-main-sidebar .bbf-nav [data-nav="journey"]')?.click() },
        ...Object.entries(CAMPUS_ETA).map(([code, eta]) => ({
          group: vi ? 'Trường đến ĐHQG-HCM' : 'VNU-HCM Campuses',
          title: code,
          sub: vi ? eta.vi : eta.en,
          tag: vi ? 'Chọn chuyến' : 'Plan',
          run: () => {
            if (window.B4UPlanBridge?.request) window.B4UPlanBridge.request({ campus: code });
            else window.B4UMISStudent?.open('decision');
          }
        }))
      ];
    };

    let focusIdx = -1;
    let currentList = [];

    const renderPop = (q = '') => {
      const needle = q.trim().toLowerCase();
      const all = getItems();
      currentList = needle
        ? all.filter(it => (it.title + ' ' + it.sub + ' ' + it.tag).toLowerCase().includes(needle))
        : all.slice(0, 7);
      focusIdx = -1;
      if (!currentList.length) {
        pop.innerHTML = '<div class="sw-search-group">' + esc(isVI() ? 'Không có kết quả phù hợp' : 'No matching destination') + '</div>';
        return;
      }
      let lastGroup = '', html = '';
      currentList.forEach((it, idx) => {
        if (it.group !== lastGroup) {
          html += '<div class="sw-search-group">' + esc(it.group) + '</div>';
          lastGroup = it.group;
        }
        html += '<button type="button" class="sw-search-item" data-sw-idx="' + idx + '"><span><strong>' +
          esc(it.title) + '</strong><small>' + esc(it.sub) + '</small></span><span class="sw-search-tag">' +
          esc(it.tag) + '</span></button>';
      });
      pop.innerHTML = html;
    };

    const openPop = () => { renderPop(input.value); pop.hidden = false; };
    const closePop = () => { pop.hidden = true; focusIdx = -1; };

    input.addEventListener('focus', openPop);
    input.addEventListener('input', () => { renderPop(input.value); pop.hidden = false; });
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closePop(); input.blur(); return; }
      if (pop.hidden) return;
      const btns = [...pop.querySelectorAll('.sw-search-item')];
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        focusIdx = (focusIdx + 1) % Math.max(1, btns.length);
        btns.forEach((b, i) => b.classList.toggle('is-focus', i === focusIdx));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        focusIdx = (focusIdx - 1 + btns.length) % Math.max(1, btns.length);
        btns.forEach((b, i) => b.classList.toggle('is-focus', i === focusIdx));
      } else if (e.key === 'Enter' && focusIdx >= 0 && currentList[focusIdx]) {
        e.preventDefault();
        currentList[focusIdx].run();
        closePop();
        input.value = '';
        input.blur();
      }
    });
    pop.addEventListener('mousedown', e => {
      const btn = e.target.closest('.sw-search-item');
      if (!btn) return;
      e.preventDefault();
      const idx = Number(btn.dataset.swIdx);
      if (currentList[idx]) currentList[idx].run();
      closePop();
      input.value = '';
    });
    document.addEventListener('click', e => {
      if (!searchWrap.contains(e.target)) closePop();
    });
    document.addEventListener('keydown', e => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement?.tagName;
        if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && !document.documentElement.classList.contains('bbl-locked')) {
          e.preventDefault();
          input.focus();
        }
      }
    });
  }

  /* --------------------------------------------------------------------------
     7. HOME HERO PARALLAX, ROUTE LABELS, TELEMETRY PILL, RADIAL GAUGE & SHORTCUTS
     -------------------------------------------------------------------------- */
  function setText(element, value) {
    if (element && element.textContent !== value) element.textContent = value;
  }

  function enhanceHome() {
    const hero = document.querySelector('#bboard-home .b4home-hero');
    if (hero) {
      if (!hero.dataset.swParallax && !reduceMotion()) {
        hero.dataset.swParallax = '1';
        const photo = hero.querySelector('.bh-hero-photo');
        hero.addEventListener('pointermove', e => {
          if (!photo) return;
          const r = hero.getBoundingClientRect();
          const dx = ((e.clientX - r.left) / r.width - 0.5) * -14;
          const dy = ((e.clientY - r.top) / r.height - 0.5) * -9;
          photo.style.setProperty('--hero-px', dx.toFixed(1) + 'px');
          photo.style.setProperty('--hero-py', dy.toFixed(1) + 'px');
        });
        hero.addEventListener('pointerleave', () => {
          if (!photo) return;
          photo.style.setProperty('--hero-px', '0px');
          photo.style.setProperty('--hero-py', '0px');
        });
      }

      const rail = hero.querySelector('.campus-rail');
      if (rail && !rail.querySelector('.campus-rail-label')) {
        const startLbl = document.createElement('span');
        startLbl.className = 'campus-rail-label is-start';
        startLbl.textContent = 'KTX Khu B';
        const endLbl = document.createElement('span');
        endLbl.className = 'campus-rail-label is-end';
        endLbl.textContent = 'HCMUT';
        rail.append(startLbl, endLbl);
      }

      const rel = getLiveRelease();
      const stats = getBusStats(rel);
      const busB = stats.find(s => s.trip.id === 'R2') || stats[0];
      const formCampus = document.querySelector('#mis-home-form select[name="campus"]')?.value || 'HCMUT';
      const endLbl = hero.querySelector('.campus-rail-label.is-end');
      setText(endLbl, formCampus);

      let pill = hero.querySelector('.sw-hero-telemetry');
      if (!pill) {
        pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'sw-hero-telemetry';
        pill.innerHTML = '<i class="sw-hero-telemetry-dot"></i><div><strong></strong><span></span></div>';
        pill.addEventListener('click', () => window.B4UMISStudent?.open('decision'));
        hero.append(pill);
      }
      if (busB?.est?.known) {
        const boardPct = Math.round((1 - busB.est.share) * 100);
        const isAlert = busB.est.share >= 0.15;
        pill.classList.toggle('is-warn', isAlert);
        const title = isVI()
          ? `${busB.trip.id === 'R2' ? 'Bus B · Cổng 2' : 'Bus A · Cổng 1'} · ${boardPct}% lên được`
          : `${busB.trip.id === 'R2' ? 'Bus B · Gate 2' : 'Bus A · Gate 1'} · ${boardPct}% boarding`;
        const sub = isVI()
          ? `${rel.id} · ${isAlert ? 'Cảnh báo đông khách' : 'Dữ liệu quan sát'}`
          : `${rel.id} · ${isAlert ? 'Crowding alert active' : 'Observed data'}`;
        setText(pill.querySelector('strong'), title);
        setText(pill.querySelector('span'), sub);
      }
    }

    const summary = document.querySelector('#mis-home .mis-home-summary');
    if (summary) {
      if (!summary.dataset.swClick) {
        summary.dataset.swClick = '1';
        summary.addEventListener('click', e => {
          if (e.target.closest('button, a')) return;
          window.B4UMISStudent?.open('decision');
        });
      }
      const rel = getDisplayedRelease();
      const stats = getBusStats(rel);
      const h2Text = summary.querySelector('h2')?.textContent || '';
      const matched = stats.find(s => h2Text.includes(s.trip.id === 'R2' ? 'Bus B' : 'Bus A'));
      if (matched?.est?.known && !summary.querySelector('.sw-gauge-wrap')) {
        const share = matched.est.share;
        const okPct = Math.round((1 - share) * 100);
        const r = 30, circ = 2 * Math.PI * r;
        const offset = (circ * (1 - okPct / 100)).toFixed(1);
        const warnCls = share >= 0.25 ? 'is-danger' : share >= 0.15 ? 'is-warn' : '';
        summary.classList.toggle('is-alert', share >= 0.15);

        const copyWrap = document.createElement('div');
        copyWrap.className = 'sw-summary-copy';
        while (summary.firstChild) copyWrap.append(summary.firstChild);

        const gauge = document.createElement('div');
        gauge.className = 'sw-gauge-wrap ' + warnCls;
        gauge.setAttribute('aria-hidden', 'true');
        gauge.innerHTML = `<svg viewBox="0 0 74 74"><circle class="sw-gauge-bg" cx="37" cy="37" r="${r}"/><circle class="sw-gauge-fg" cx="37" cy="37" r="${r}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset}"/></svg><div class="sw-gauge-num"><b>${okPct}%</b><small>${esc(isVI() ? 'lên được' : 'board')}</small></div>`;
        summary.append(copyWrap, gauge);
      }
    }

    const cards = document.querySelectorAll('#bboard-home .b4mis-shortcuts button');
    const cardBadges = {
      forecast: { vi: 'Rủi ro 2 cổng', en: '2-Gate Risk' },
      routes:   { vi: '7 trường ĐHQG', en: '7 Campuses' },
      journey:  { vi: 'Vé điện tử', en: 'Boarding Pass' },
    };
    cards.forEach(btn => {
      const key = btn.dataset.b4misGo;
      const spec = cardBadges[key];
      if (!spec) return;
      let pill = btn.querySelector('.sw-card-pill');
      if (!pill) {
        pill = document.createElement('i');
        pill.className = 'sw-card-pill';
        btn.append(pill);
      }
      setText(pill, isVI() ? spec.vi : spec.en);
    });
  }

  /* --------------------------------------------------------------------------
     8. DECISION STUDIO: QUICK SCENARIOS + TIME SCRUBBER + INTERACTIVE SVG CORRIDOR MAP + RINGS
     -------------------------------------------------------------------------- */
  function renderCorridorMap(studio) {
    const results = studio.querySelector('#mis-results');
    if (!results) return;
    const optionsEl = results.querySelector('.mis-options');
    if (!optionsEl) return;

    const mainCard = results.querySelector('.mis-trip[data-role="main"]');
    const mainId = mainCard?.dataset.trip;
    const mainTitle = mainCard?.querySelector('h3')?.textContent || '';
    const campus = document.querySelector('#mis-trip-form select[name="campus"]')?.value || 'HCMUT';
    const depart = document.querySelector('#mis-trip-form input[name="depart"]')?.value || '06:30';
    const rel = getDisplayedRelease();
    const stats = getBusStats(rel, window.B4UMISModel.minute(depart));
    const statA = stats.find(s => s.trip.id === 'R1');
    const statB = stats.find(s => s.trip.id === 'R2');
    const pctA = statA?.est?.known ? Math.round(statA.est.share * 100) : null;
    const pctB = statB?.est?.known ? Math.round(statB.est.share * 100) : null;
    const vi = isVI();

    const canChoose = id => Boolean(results.querySelector(`.mis-trip[data-trip="${id}"] [data-mis-action="choose"]`));
    const choiceState = id => `aria-pressed="${mainId === id}" ${mainId !== id && !canChoose(id) ? 'disabled' : ''}`;
    const sig = `${canChoose('R1')}|${canChoose('R2')}|${mainId}|${campus}|${depart}|${pctA}|${pctB}|${rel?.id}|${getLang()}`;
    let mapEl = results.querySelector('.sw-corridor');
    if (mapEl && mapEl.dataset.sig === sig) return;
    if (!mapEl) {
      mapEl = document.createElement('section');
      mapEl.className = 'sw-corridor';
      const anchor = results.querySelector('.campus-time') || optionsEl;
      anchor.after(mapEl);
    }
    mapEl.dataset.sig = sig;

    const colA = pctA === null ? '#94a3b8' : pctA >= 25 ? '#f87171' : pctA >= 15 ? '#fbbf24' : '#34d399';
    const colB = pctB === null ? '#94a3b8' : pctB >= 25 ? '#f87171' : pctB >= 15 ? '#fbbf24' : '#34d399';
    const isAMain = mainId === 'R1';
    const isBMain = mainId === 'R2';
    const lblA = pctA === null ? (vi ? 'Chưa rõ' : 'Unknown') : `${100 - pctA}% ${vi ? 'lên được' : 'board'}`;
    const lblB = pctB === null ? (vi ? 'Chưa rõ' : 'Unknown') : `${100 - pctB}% ${vi ? 'lên được' : 'board'}`;

    mapEl.innerHTML =
      `<div class="sw-corridor-head"><strong>🗺️ ${esc(vi ? 'Bản đồ hành lang 2 cổng KTX Khu B' : 'Two-gate route diagram')}</strong><span>${esc(vi ? 'Chọn một tuyến đủ điều kiện trên sơ đồ' : 'Click a gate corridor to switch choice')}</span></div>` +
      `<svg class="sw-corridor-svg" viewBox="0 0 640 132" role="img" aria-label="${esc(vi ? 'Sơ đồ hành lang Cổng 1 và Cổng 2 đến ' + campus : 'Corridor diagram from Gate 1 and Gate 2 to ' + campus)}">` +
      `<defs><filter id="sw-glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` +
      /* Gate 1 / Bus A upper arc */
      `<g class="sw-corridor-lane" data-sw-pick="R1" opacity="${isAMain ? '1' : '0.78'}">` +
        `<path d="M 86 66 C 175 18, 455 18, 554 66" fill="none" stroke="${colA}" stroke-width="${isAMain ? 4 : 2.5}" class="sw-lane-dash ${isAMain ? 'is-primary' : ''}" filter="url(#sw-glow)"/>` +
        `<rect x="234" y="8" width="172" height="32" rx="16" fill="rgba(9,24,48,0.9)" stroke="${colA}" stroke-width="${isAMain ? 2 : 1.2}"/>` +
        `<text x="320" y="22" text-anchor="middle" fill="#fff" font-size="11" font-weight="750">${esc(vi ? 'Cổng 1 · Bus A (đi bộ 5p)' : 'Gate 1 · Bus A (5m walk)')}</text>` +
        `<text x="320" y="35" text-anchor="middle" fill="${colA}" font-size="10" font-weight="700">${esc(lblA)}</text>` +
      `</g>` +
      /* Gate 2 / Bus B lower arc */
      `<g class="sw-corridor-lane" data-sw-pick="R2" opacity="${isBMain ? '1' : '0.78'}">` +
        `<path d="M 86 66 C 175 114, 455 114, 554 66" fill="none" stroke="${colB}" stroke-width="${isBMain ? 4 : 2.5}" class="sw-lane-dash ${isBMain ? 'is-primary' : ''}" filter="url(#sw-glow)"/>` +
        `<rect x="234" y="92" width="172" height="32" rx="16" fill="rgba(9,24,48,0.9)" stroke="${colB}" stroke-width="${isBMain ? 2 : 1.2}"/>` +
        `<text x="320" y="106" text-anchor="middle" fill="#fff" font-size="11" font-weight="750">${esc(vi ? 'Cổng 2 · Bus B (đi bộ 9p)' : 'Gate 2 · Bus B (9m walk)')}</text>` +
        `<text x="320" y="119" text-anchor="middle" fill="${colB}" font-size="10" font-weight="700">${esc(lblB)}</text>` +
      `</g>` +
      /* Origin node */
      `<g><rect x="6" y="45" width="90" height="42" rx="12" fill="#183f78" stroke="#7dd3fc" stroke-width="1.6"/>` +
        `<text x="51" y="63" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="800">KTX Khu B</text>` +
        `<text x="51" y="78" text-anchor="middle" fill="#bae6fd" font-size="10" font-weight="700">${esc(depart)}</text></g>` +
      /* Destination node */
      `<g><rect x="544" y="45" width="90" height="42" rx="12" fill="#134e4a" stroke="#5eead4" stroke-width="1.6"/>` +
        `<text x="589" y="63" text-anchor="middle" fill="#fff" font-size="12" font-weight="800">${esc(campus)}</text>` +
        `<text x="589" y="78" text-anchor="middle" fill="#a7f3d0" font-size="9.5" font-weight="700">${esc(rel?.id || 'MIS-0700-v1')}</text></g>` +
      `</svg>` +
      `<div class="sw-corridor-legend"><span>${esc(vi ? 'Đang chọn chính:' : 'Active primary:')} <strong style="color:#fff">${esc(mainTitle)}</strong></span>` +
      `<div style="display:flex;gap:6px">` +
        `<button type="button" data-sw-pick="R2" ${choiceState('R2')} class="${isBMain ? 'is-selected' : ''}">Bus B · ${esc(vi ? 'Cổng 2' : 'Gate 2')}</button>` +
        `<button type="button" data-sw-pick="R1" ${choiceState('R1')} class="${isAMain ? 'is-selected' : ''}">Bus A · ${esc(vi ? 'Cổng 1' : 'Gate 1')}</button>` +
      `</div></div>`;

    if (!mapEl.dataset.swClick) {
      mapEl.dataset.swClick = '1';
      mapEl.addEventListener('click', e => {
        const target = e.target.closest('[data-sw-pick]');
        if (!target) return;
        const routeId = target.dataset.swPick;
        const chooseBtn = studio.querySelector(`.mis-trip[data-trip="${routeId}"] button[data-mis-action="choose"]`);
        if (!chooseBtn) return;
        const keyboard = e.detail === 0;
        chooseBtn.click();
        if (keyboard) {
          renderCorridorMap(studio);
          studio.querySelector(`.sw-corridor button[data-sw-pick="${routeId}"]`)?.focus({preventScroll: true});
        }
      });
    }
  }

  function enhanceStudio() {
    const studio = document.getElementById('mis-studio');
    if (!studio) return;

    const heroArt = studio.querySelector('.mis-art-studio');
    if (heroArt) {
      let badge = heroArt.querySelector('.sw-hero-badge');
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'sw-hero-badge';
        badge.innerHTML = '<i></i><span></span>';
        heroArt.append(badge);
      }
      const rel = getDisplayedRelease();
      badge.hidden = !rel;
      setText(badge.querySelector('span'), rel
        ? `${rel.id} · ${rel.rows.length} ${isVI() ? 'chuyến quan sát' : 'observations'}`
        : '');
    }

    // Quick Scenario Bar + Interactive Departure Time Scrubber
    const grid = studio.querySelector('.mis-studio-grid');
    if (grid && !studio.querySelector('.sw-preset-bar')) {
      const bar = document.createElement('div');
      bar.className = 'sw-preset-bar';
      const vi = isVI();
      const presets = [
        { id: 'early', label: vi ? '06:15 · Sớm thoải mái' : '06:15 · Early buffer', depart: '06:15', deadline: '07:00', priority: 'default' },
        { id: 'base', label: vi ? '06:30 · Ca mẫu 07:00' : '06:30 · 07:00 demo', caseId: 'base' },
        { id: 'tight', label: vi ? '06:38 · Sát giờ lớp' : '06:38 · Tight window', depart: '06:38', deadline: '07:00', priority: 'default' },
        { id: 'priority', label: vi ? 'Hai xe cùng kịp giờ' : 'Both buses on time', caseId: 'priority' },
        { id: 'unknown', label: vi ? 'Thiếu mẫu Cổng 2' : 'Missing Gate 2', caseId: 'unknown' },
      ];
      const curDepart = document.querySelector('#mis-trip-form input[name="depart"]')?.value || '06:30';
      const curMin = Math.max(375, Math.min(405, minutes(curDepart) || 390));

      bar.innerHTML =
        '<div class="sw-preset-pills"><span class="sw-preset-label">✦ ' + esc(vi ? 'Kịch bản nhanh:' : 'Quick scenarios:') + '</span>' +
        presets.map(p => `<button type="button" class="sw-preset-pill" data-sw-preset="${p.id}">${esc(p.label)}</button>`).join('') + '</div>' +
        `<label class="sw-scrubber"><span>${esc(vi ? 'Kéo giờ rời KTX:' : 'Departure scrub:')}</span>` +
        `<input type="range" min="375" max="405" step="1" value="${curMin}" aria-label="${esc(vi ? 'Điều chỉnh giờ rời KTX' : 'Adjust departure time')}">` +
        `<strong class="sw-scrub-val">${esc(clock(curMin))}</strong></label>`;

      bar.addEventListener('click', e => {
        const btn = e.target.closest('.sw-preset-pill');
        if (!btn) return;
        const p = presets.find(x => x.id === btn.dataset.swPreset);
        if (!p) return;
        bar.querySelectorAll('.sw-preset-pill').forEach(b => b.classList.toggle('is-active', b === btn));
        if (p.caseId) {
          window.B4UMISStudent?.open('decision', p.caseId);
        } else {
          const form = document.getElementById('mis-trip-form');
          if (form) {
            if (form.elements.depart) form.elements.depart.value = p.depart;
            if (form.elements.deadline) form.elements.deadline.value = p.deadline;
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          }
        }
      });

      const slider = bar.querySelector('input[type="range"]');
      const readout = bar.querySelector('.sw-scrub-val');
      if (slider) {
        slider.addEventListener('input', () => {
          const val = clock(Number(slider.value));
          if (readout) readout.textContent = val;
          const form = document.getElementById('mis-trip-form');
          if (form?.elements?.depart) {
            form.elements.depart.value = val;
            form.elements.depart.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      }
      grid.parentElement.insertBefore(bar, grid);
    } else {
      const formDepart = document.querySelector('#mis-trip-form input[name="depart"]')?.value;
      const slider = studio.querySelector('.sw-scrubber input[type="range"]');
      const readout = studio.querySelector('.sw-scrub-val');
      if (formDepart && slider && document.activeElement !== slider) {
        const m = minutes(formDepart);
        if (m !== null && m >= 375 && m <= 405) slider.value = String(m);
        setText(readout, formDepart);
      }
    }

    // Historical boarding share for each bus card
    studio.querySelectorAll('.mis-trip').forEach(card => {
      if (card.querySelector('.sw-trip-ring')) return;
      const ev = card.querySelector('.mis-evidence');
      if (!ev) return;
      const strongText = ev.querySelector('strong')?.textContent || '';
      const match = /([\d.,]+)\s*%/.exec(strongText);
      const r = 21, circ = 2 * Math.PI * r;
      let pctText = '?', offset = circ, color = '#94a3b8';
      if (match) {
        const leftPct = parseFloat(match[1].replace(',', '.'));
        if (Number.isFinite(leftPct)) {
          const okPct = Math.max(0, Math.min(100, Math.round(100 - leftPct)));
          pctText = okPct + '%';
          offset = (circ * (1 - okPct / 100)).toFixed(1);
          color = leftPct >= 25 ? '#dc2626' : leftPct >= 15 ? '#d97706' : '#0f9d7e';
        }
      }
      const ring = document.createElement('div');
      ring.className = 'sw-trip-ring';
      ring.title = isVI() ? 'Ước tính tỷ lệ lên được xe (minh họa)' : 'Illustrative boarding success rate';
      ring.innerHTML = `<svg viewBox="0 0 52 52"><circle class="ring-bg" cx="26" cy="26" r="${r}"/><circle class="ring-fg" cx="26" cy="26" r="${r}" stroke="${color}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset}"/></svg><span>${esc(pctText)}</span>`;
      card.append(ring);
    });

    renderCorridorMap(studio);
  }

  /* --------------------------------------------------------------------------
     9. FORECAST VIEW: GATE PRESSURE RADAR VISUALIZER
     -------------------------------------------------------------------------- */
  function enhanceForecast() {
    const fc = document.getElementById('mis-forecast');
    if (!fc) return;
    const heroArt = fc.querySelector('.mis-art-forecast');
    const rel = getDisplayedRelease();
    if (heroArt && rel) {
      let badge = heroArt.querySelector('.sw-hero-badge');
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'sw-hero-badge';
        badge.innerHTML = '<i></i><span></span>';
        heroArt.append(badge);
      }
      setText(badge.querySelector('span'), `${rel.id} · ${rel.window.join('–')}`);
    }

    const options = fc.querySelector('.mis-options');
    if (!options || !rel) return;
    const stats = getBusStats(rel).filter(s => s.est?.known);
    if (!stats.length) return;

    let radar = fc.querySelector('.sw-gate-radar');
    const sig = rel.id + '|' + stats.map(s => `${s.trip.id}:${s.est.left}/${s.est.attempts}`).join(',') + '|' + getLang();
    if (radar && radar.dataset.sig === sig) return;
    if (!radar) {
      radar = document.createElement('section');
      radar.className = 'sw-gate-radar';
      options.parentElement.insertBefore(radar, options);
    }
    radar.dataset.sig = sig;
    const vi = isVI();
    const maxScale = 50;
    const sorted = [...stats].sort((a, b) => a.est.share - b.est.share);
    const best = sorted[0], worst = sorted[sorted.length - 1];
    const diffPts = Math.round((worst.est.share - best.est.share) * 100);
    const anyHigh = stats.some(s => s.est.share >= 0.15);
    const bestName = best.trip.id === 'R2' ? (vi ? 'Cổng 2 · Bus B' : 'Gate 2 · Bus B') : (vi ? 'Cổng 1 · Bus A' : 'Gate 1 · Bus A');
    const deltaLabel = stats.length === 1
      ? (vi ? 'Chỉ một cổng đủ mẫu' : 'Only one gate has sufficient evidence')
      : diffPts > 0
        ? (vi ? `${bestName} thấp hơn ${diffPts} điểm phần trăm` : `${bestName} is ${diffPts} percentage points lower`)
        : (vi ? 'Hai cổng có tỷ lệ tương đương' : 'Similar rates across gates');

    const rowsHtml = stats.map(({ trip, est }) => {
      const pct = est.share * 100;
      const fillW = Math.min(100, Math.max(4, (pct / maxScale) * 100)).toFixed(1);
      const cls = pct >= 25 ? 'is-danger' : pct >= 15 ? 'is-warn' : '';
      const gateName = trip.gate === 'front'
        ? (vi ? 'Cổng 1 · Cổng trước · Bus A' : 'Gate 1 · Front · Bus A')
        : (vi ? 'Cổng 2 · Cổng sau · Bus B' : 'Gate 2 · Back · Bus B');
      return `<div class="sw-radar-row"><div class="sw-radar-meta"><strong>${esc(gateName)}</strong><span>${pct.toFixed(1).replace('.0','')}% · ${est.left}/${est.attempts} ${esc(vi ? 'lượt không lên được' : 'left behind')}</span></div><div class="sw-radar-track"><div class="sw-radar-fill ${cls}" style="width:${fillW}%"></div><i class="sw-radar-thresh" data-label="${esc(vi ? 'Ngưỡng 15%' : '15% alert')}"></i></div></div>`;
    }).join('');

    radar.innerHTML = `<div class="sw-radar-head"><h2>⚡ ${esc(vi ? 'So sánh áp lực lên xe giữa 2 cổng' : 'Gate Boarding Pressure Comparison')}</h2><span class="sw-radar-delta ${anyHigh && best.est.share >= 0.15 ? 'is-warn' : ''}">${esc(deltaLabel)}</span></div><div class="sw-radar-rows">${rowsHtml}</div><div class="sw-radar-foot"><span>${esc(vi ? 'Bản dữ liệu đang xem:' : 'Displayed release:')} <strong>${esc(rel.id)}</strong></span><span>${esc(vi ? 'Vạch đứng là ngưỡng cảnh báo mô phỏng 15%.' : 'Vertical marker shows the 15% illustrative alert threshold.')}</span></div>`;
  }

  /* --------------------------------------------------------------------------
     10. MY JOURNEY: DIGITAL BOARDING PASS & ENRICHED EMPTY STATE
     -------------------------------------------------------------------------- */
  function enhanceJourney() {
    const jr = document.getElementById('mis-journey');
    if (!jr) return;

    const heroArt = jr.querySelector('.mis-art-journey');
    if (heroArt && !heroArt.querySelector('.sw-journey-sign')) {
      const sign = document.createElement('div');
      sign.className = 'sw-journey-sign';
      sign.innerHTML = `<small>KTX KHU B</small><strong>${esc(isVI() ? 'Cổng 1 · Cổng 2' : 'Gate 1 · Gate 2')}</strong>`;
      heroArt.append(sign);
    }

    const meta = jr.querySelector('.mis-saved-meta');
    if (meta && !jr.querySelector('.sw-pass-banner')) {
      const mainCard = jr.querySelector('.mis-trip[data-role="main"]');
      const copy = key => window.B4UMISCopy(key, getLang());
      const title = mainCard?.querySelector('h3')?.textContent?.trim();
      const arrival = mainCard?.querySelector('.mis-time dd')?.textContent?.trim();
      const arrivalLabel = mainCard?.querySelector('.mis-time dt')?.textContent;
      const values = [...meta.querySelectorAll('dd')].map(node => node.textContent.trim());
      const [, releaseId, campus, , depart, deadline] = values;
      if (!title || !arrival || !releaseId || !campus || !depart || !deadline) return;
      const storage = window.B4UAccounts?.active() ? 'cloudSaved'
        : typeof window.B4UMISOps?.office?.connected === 'function' ? 'saved' : 'browserSaved';
      const storeLabel = copy(storage);
      const tripContext = [copy('depart') + ' ' + depart, copy('deadline') + ' ' + deadline, releaseId].join(' · ');

      const banner = document.createElement('section');
      banner.className = 'sw-pass-banner';
      banner.innerHTML = `<div><div class="sw-pass-kicker">✦ ${esc(storeLabel)}</div><div class="sw-pass-route"><span>KTX Khu B</span><span class="sw-pass-arrow">🚌 ${esc(title)} →</span><span>${esc(campus)}</span></div><div class="sw-pass-sub">${esc(tripContext)}</div></div><div class="sw-pass-stub"><strong>${esc(arrival)}</strong><small>${esc(arrivalLabel)}</small><div class="sw-pass-barcode" aria-hidden="true"></div></div>`;
      const options = jr.querySelector('.mis-options');
      if (options) options.parentElement.insertBefore(banner, options);
    }

    const empty = jr.querySelector('.mis-empty');
    if (empty && !empty.dataset.swEnriched) {
      empty.dataset.swEnriched = '1';
      const vi = isVI();
      const h2 = empty.querySelector('h2');
      const existingBtn = empty.querySelector('button');
      const left = document.createElement('div');
      if (h2) left.append(h2);
      const p = document.createElement('p');
      p.style.cssText = 'color:#4c6278;margin-top:6px;font-size:13.5px';
      p.textContent = vi
        ? 'Lưu lựa chọn chính kèm Plan B từ Decision Studio để xem lại bất cứ lúc nào sau khi tải lại trang.'
        : 'Save your primary route and Plan B from Decision Studio to reopen anytime across reloads.';
      left.append(p);
      const actions = document.createElement('div');
      actions.className = 'sw-empty-actions';
      if (existingBtn) actions.append(existingBtn);
      const quickBtn = document.createElement('button');
      quickBtn.type = 'button';
      quickBtn.className = 'mis-button is-subtle';
      quickBtn.textContent = vi ? 'Mở & thử ca mẫu 07:00 →' : 'Try 07:00 sample trip →';
      quickBtn.addEventListener('click', () => window.B4UMISStudent?.open('decision', 'base'));
      actions.append(quickBtn);
      left.append(actions);

      const ghost = document.createElement('div');
      ghost.className = 'sw-ghost-pass';
      const sampleBus = getBusStats(window.B4UMISModel.fixture()).find(({trip}) => trip.id === 'R2');
      const sampleRisk = sampleBus.est.displayPct + (vi ? ' không lên được' : ' left behind');
      ghost.innerHTML = `<small>${esc(vi ? 'Xem trước vé hành trình' : 'Boarding pass preview')}</small><strong>KTX Khu B → HCMUT (07:00)</strong><p>${esc(vi ? 'Phương án chính: Bus B · Cổng 2 (06:54–06:59) · Plan B: Bus A · Cổng 1' : 'Primary: Bus B · Gate 2 (06:54–06:59) · Plan B: Bus A · Gate 1')}</p><div class="sw-ghost-chips"><span>MIS-0700-v1</span><span>${esc(sampleRisk)}</span><span>${esc(isSQLiteLive() ? 'SQLite' : (vi ? 'Bộ mẫu demo' : 'Demo sample'))}</span></div>`;
      empty.replaceChildren(left, ghost);
    }
  }

  /* --------------------------------------------------------------------------
     11. OPERATIONS MIS: LIVE PIPELINE STATUS STRIP (100% ASYNC-SAFE, NO ROLE MUTATION)
     -------------------------------------------------------------------------- */
  function enhanceOperations() {
    const ops = document.getElementById('bbx-operations');
    if (!ops) return;
    const tabs = ops.querySelector('.ops-tabs');
    if (!tabs) return;
    const office = window.B4UMISOps?.office;
    const rel = getLiveRelease();
    if (!rel) return;

    // Read queue safely without mutating office.role()!
    let queueArr = [];
    try {
      const q = office?.queue?.();
      if (Array.isArray(q)) queueArr = q;
    } catch {}
    const pendingCount = queueArr.filter(item => item.stage === 'pending').length;
    const stagedCount = queueArr.filter(item => item.stage === 'staged').length;

    const stats = getBusStats(rel).filter(s => s.est?.known);
    const totalLeft = stats.reduce((a, s) => a + s.est.left, 0);
    const totalAtt = stats.reduce((a, s) => a + s.est.attempts, 0);
    const avgPct = totalAtt ? ((totalLeft * 100) / totalAtt).toFixed(1) + '%' : '—';
    const vi = isVI();
    const liveDb = isSQLiteLive();

    let strip = ops.querySelector('.sw-ops-strip');
    if (!strip) {
      strip = document.createElement('div');
      strip.className = 'sw-ops-strip';
      tabs.after(strip);
    }
    const sig = `${rel.id}|${stats.length}|${pendingCount}|${stagedCount}|${avgPct}|${liveDb}|${getLang()}`;
    if (strip.dataset.sig === sig) return;
    strip.dataset.sig = sig;
    const fourthCard = liveDb
      ? `<div class="sw-ops-kpi is-db"><small>${esc(vi ? 'Kết nối cơ sở dữ liệu' : 'Database engine')}</small><strong>● SQLite Live${stagedCount ? ' · ' + stagedCount + (vi ? ' chờ phát hành' : ' staged') : ''}</strong></div>`
      : `<div class="sw-ops-kpi"><small>${esc(vi ? 'Hàng duyệt quan sát' : 'Review queue')}</small><strong>${pendingCount} ${esc(vi ? 'chờ duyệt' : 'pending')}${stagedCount ? ' · ' + stagedCount + (vi ? ' đã duyệt' : ' staged') : ''}</strong></div>`;

    strip.innerHTML =
      `<div class="sw-ops-kpi is-live"><small>${esc(vi ? 'Bản công bố hiện hành' : 'Active release')}</small><strong>${esc(rel.id)}</strong></div>` +
      `<div class="sw-ops-kpi"><small>${esc(vi ? 'Độ phủ cửa sổ cổng' : 'Gate window coverage')}</small><strong>${stats.length}/2 ${esc(vi ? 'cổng đủ mẫu' : 'gates ready')}</strong></div>` +
      `<div class="sw-ops-kpi ${totalAtt && totalLeft / totalAtt >= 0.15 ? 'is-alert' : ''}"><small>${esc(vi ? 'Tỷ lệ không lên được' : 'Left-behind share')}</small><strong>${esc(avgPct)} (${totalLeft}/${totalAtt})</strong></div>` +
      fourthCard;
  }

  /* --------------------------------------------------------------------------
     12. FIX MIXED ENGLISH / VIETNAMESE STRINGS
     -------------------------------------------------------------------------- */
  const VI_MAP = new Map([
    ['Notification preferences', 'Tùy chọn thông báo'],
    ['Control what B4UBoard highlights first when crowding, feasibility, or route conditions change.', 'Chọn loại thông báo B4UBoard ưu tiên hiển thị khi mức đông khách hoặc điều kiện tuyến thay đổi.'],
    ['Boarding risk alerts', 'Cảnh báo rủi ro lên xe'],
    ['Departure reminders', 'Nhắc giờ khởi hành'],
    ['Service updates', 'Cập nhật dịch vụ'],
    ['Report feedback', 'Phản hồi báo cáo'],
    ['Community insights', 'Góc nhìn cộng đồng'],
    ['Limit alerts during low-attention periods.', 'Hạn chế thông báo vào khung giờ nghỉ ngơi.'],
    ['Language preferences', 'Tùy chọn ngôn ngữ'],
    ['Accessibility & comfort', 'Trợ năng & hiển thị thoải mái'],
    ['Choose the settings that make B4UBoard more comfortable to use.', 'Tùy chỉnh giao diện để sử dụng B4UBoard dễ đọc và thuận tiện hơn.'],
    ['Text size', 'Cỡ chữ hiển thị'],
    ['Choose a comfortable reading size.', 'Chọn kích thước chữ dễ đọc nhất với bạn.'],
    ['Default', 'Mặc định'],
    ['Large (115%)', 'Lớn (115%)'],
    ['Extra large (130%)', 'Rất lớn (130%)'],
    ['High contrast', 'Độ tương phản cao'],
    ['Darker text, solid surfaces and stronger borders and controls.', 'Chữ đậm hơn, bề mặt rõ nét và viền nút nổi bật hơn.'],
    ['Reduce motion', 'Giảm hiệu ứng chuyển động'],
    ['Turns off transitions and animations. Also follows your device setting.', 'Tắt hiệu ứng chuyển cảnh và hoạt ảnh theo thiết lập thiết bị.'],
    ['Voice guidance', 'Hướng dẫn bằng giọng nói'],
    ['Adds a “Read my decision aloud” button to Decision Studio. Speaks only when you press it and never reads profile details.', 'Thêm nút “Đọc to quyết định” trong Decision Studio. Chỉ đọc khi bạn nhấn và không đọc thông tin cá nhân.'],
    ['Shows short explanations of terms such as “feasible”, “uncertain” and “boarding risk”.', 'Hiển thị giải thích ngắn cho các thuật ngữ như “khả thi”, “chưa rõ” và “rủi ro lên xe”.'],
    ['Use your device’s screen reader to navigate labelled controls.', 'Sử dụng trình đọc màn hình của thiết bị để điều hướng các nút có nhãn.'],
    ['Demo guest', 'Khách demo'],
    ['Enhanced focus ring', 'Viền tiêu điểm nổi bật'],
    ['A thicker, high-contrast outline on whatever has keyboard focus.', 'Hiển thị khung viền rõ nét khi điều hướng bằng bàn phím.'],
    ['Plain-language help', 'Giải thích thuật ngữ ngắn gọn'],
    ['Screen readers', 'Trình đọc màn hình'],
    ['Device setting', 'Theo thiết bị'],
    ['Preview', 'Xem trước'],
    ['Standard', 'Tiêu chuẩn'],
    ['Data, journey & demo scope', 'Dữ liệu, hành trình & phạm vi demo'],
    ['Saved journey', 'Hành trình đã lưu'],
    ['No journey saved yet.', 'Chưa có hành trình nào được lưu.'],
    ['Trip reports stored in this browser', 'Báo cáo chuyến đi đã lưu'],
    ['Reset profile', 'Đặt lại hồ sơ'],
    ['University / account label', 'Trường / nhãn tài khoản'],
    ['Student ID or role', 'Mã sinh viên hoặc vai trò'],
    ['Phone number', 'Số điện thoại'],
    ['Field of study', 'Ngành học'],
    ['Study year / level', 'Năm học / trình độ'],
    ['Profile mode', 'Chế độ hồ sơ'],
    ['Destination campus', 'Trường đến mặc định'],
    ['Preferred boarding stop', 'Trạm đón ưu tiên'],
    ['Class starts at', 'Giờ vào lớp mặc định'],
    ['Decision context', 'Bối cảnh quyết định'],
    ['Boarding Risk Awareness →', 'Dự báo lên xe →'],
    ['Decision support →', 'Hỗ trợ chọn tuyến →'],
    ['Unmet demand feedback →', 'Báo cáo khó khăn lên xe →'],
    ['Open →', 'Mở →'],
    ['Clear', 'Xóa'],
    ['Explore routes →', 'Khám phá tuyến →'],
    ['Export CSV', 'Xuất CSV'],
    ['Save a plan', 'Lưu kế hoạch'],
    ['Open the original illustrated route catalogue', 'Mở danh mục tuyến minh họa gốc'],
    ['Open the original illustrative Forecast showcase', 'Mở bản minh họa Dự báo gốc'],
  ]);

  function localizeMixedText() {
    if (!isVI()) return;
    const targets = document.querySelectorAll(
      '#bbx-settings h2, #bbx-settings p, #bbx-settings b, #bbx-settings small, #bbx-settings span, #bbx-settings button, #bbx-settings option, ' +
      '#bbx-notifications strong, #bbx-notifications b, #bbx-notifications span, ' +
      '#bbx-routes summary, #bbx-routes .u19-why p'
    );
    targets.forEach(el => {
      if (el.children.length > 0 && el.tagName !== 'OPTION') return;
      const raw = el.textContent.trim();
      if (VI_MAP.has(raw)) {
        el.textContent = VI_MAP.get(raw);
      } else if (raw.startsWith('Selected Wait for the next Route')) {
        const m = /Route\s+(\d+)/.exec(raw);
        el.textContent = m
          ? `Đã chọn chờ chuyến buýt tuyến ${m[1]} tiếp theo. Phù hợp với các ràng buộc kịch bản và xếp hạng ưu tiên cao nhất.`
          : 'Phương án này phù hợp với các ràng buộc kịch bản và xếp hạng ưu tiên cao nhất.';
      } else if (raw.includes('Keep the interface bilingual-ready')) {
        el.textContent = 'Ngôn ngữ hiển thị: Tiếng Việt · Hỗ trợ chuyển đổi song ngữ tức thì cho trình chiếu và chấm điểm.';
      } else if (/^\d+\s+local entries$/.test(raw)) {
        el.textContent = raw.replace('local entries', 'bản ghi cục bộ');
      }
    });
  }

  /* --------------------------------------------------------------------------
     13. VIEW ENTRANCE CHOREOGRAPHY + REACTIVE SYNC LOOP
     -------------------------------------------------------------------------- */
  let lastViewName = '';
  function triggerViewEntrance() {
    if (reduceMotion()) return;
    const root = document.getElementById('bb-forecast');
    const view = root?.dataset?.view || '';
    if (!view || view === lastViewName) return;
    lastViewName = view;
    const target = view === 'home' ? document.querySelector('#bboard-home .bh-main')
      : view === 'decision' ? document.getElementById('mis-studio')
      : view === 'forecast' ? document.getElementById('mis-forecast')
      : view === 'journey' ? document.getElementById('mis-journey')
      : view === 'operations' ? document.getElementById('bbx-operations')
      : document.getElementById('bbx-' + view);
    if (!target) return;
    document.querySelector('#bb-forecast .sw-view-enter')?.classList.remove('sw-view-enter');
    if (!reduceMotion()) target.classList.add('sw-view-enter');
  }

  let rafId = 0;
  function syncAll() {
    rafId = 0;
    mountThemeSwitcher();
    enhanceLoginNetwork();
    enhanceSidebar();
    enhanceTopSearch();
    const view = document.getElementById('bb-forecast')?.dataset.view;
    if (view === 'home') enhanceHome();
    else if (view === 'decision') enhanceStudio();
    else if (view === 'forecast') enhanceForecast();
    else if (view === 'journey') enhanceJourney();
    else if (view === 'operations') enhanceOperations();
    else if (['settings', 'notifications', 'routes'].includes(view)) localizeMixedText();
    triggerViewEntrance();
  }
  const scheduleSync = () => {
    if (!rafId) rafId = requestAnimationFrame(syncAll);
  };

  function boot() {
    syncAll();
    const root = document.getElementById('bb-forecast');
    if (root) {
      const obs = new MutationObserver(() => scheduleSync());
      obs.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-view', 'aria-current'] });
    }
    document.addEventListener('bboard:language', () => setTimeout(syncAll, 60));
    document.addEventListener('bboard:view', () => setTimeout(syncAll, 40));
    document.addEventListener('b4u:view', () => setTimeout(syncAll, 40));
    document.addEventListener('change', e => {
      if (e.target.closest('#mis-home-form, #mis-trip-form')) setTimeout(syncAll, 50);
    });
    document.addEventListener('click', e => {
      const celebrateBtn = e.target.closest('button[data-mis-action="save"], button[data-ops="publish"]');
      if (celebrateBtn) sparkleBurst(e.clientX, e.clientY);
      if (e.target.closest('#bbx-operations button, #mis-studio button, #mis-journey button, #bbl .bbl-node')) {
        setTimeout(syncAll, 120);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
