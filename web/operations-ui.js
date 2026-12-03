
(() => {
  'use strict';

  const { office, DATE, ALERT_RATE, EXAMPLES } = window.B4UMISOps;
  const root = document.getElementById('bb-forecast');
  const main = root?.querySelector('.bbf-main');
  const pages = main?.querySelector('.bbx-pages');
  const nav = root?.querySelector('#bbx-main-sidebar .bbf-nav');
  if (!pages || !nav) return;

  const panel = document.createElement('section');
  panel.id = 'bbx-operations';
  panel.className = 'bbx-view mis-area';
  panel.setAttribute('data-bbx-translated', '');
  panel.setAttribute('data-v231-localized', '');
  pages.append(panel);
  const navButton = document.createElement('button');
  navButton.type = 'button';
  navButton.dataset.nav = 'operations';
  navButton.setAttribute('data-bbx-translated', '');
  navButton.setAttribute('data-v231-localized', '');
  navButton.innerHTML = '<svg class="bbf-icon" aria-hidden="true"><use href="#lu-clipboard-list"></use></svg><span></span>';
  nav.querySelector('[data-nav="journey"]').after(navButton);

  const language = () => window.BBoardLocale?.getLanguage?.() || 'vi';
  const en = () => language() !== 'vi';
  const t = (vi, eng) => en() ? eng : vi;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
  const number = value => new Intl.NumberFormat(t('vi-VN', 'en')).format(value);
  const pct = value => value === null ? '—' : new Intl.NumberFormat(t('vi-VN', 'en'),
    {style:'percent', maximumFractionDigits:1}).format(value);
  const day = (value, full = false) => {
    const [year, month, date] = value.split('-');
    return date + '/' + month + (full ? '/' + year : '');
  };
  const gate = value => value === 'front' ? t('Cổng 1', 'Gate 1') : t('Cổng 2', 'Gate 2');
  const bus = id => id === 'R1' ? 'Bus A' : id === 'R2' ? 'Bus B' : id;
  const count = (left, attempts) => number(left) + '/' + number(attempts);
  let view = 'chain';
  let filters = {gate: '', day: '', dataset: 'released'};
  let message = null;
  let observer;
  let redrawTrend;
  document.addEventListener('b4u:theme', () => redrawTrend?.());
  let loading = false;
  let navigation = 0;

  function button(action, label, value = '', primary = false) {
    return '<button type="button" class="mis-button' + (primary ? ' is-primary' : '') +
      '" data-ops="' + esc(action) + '" data-value="' + esc(value) + '">' + esc(label) + '</button>';
  }

  function select(name, list, value = '', attributes = '') {
    return '<select name="' + esc(name) + '" ' + attributes + '>' + list.map(([id, label]) =>
      '<option value="' + esc(id) + '"' + (value === id ? ' selected' : '') + '>' + esc(label) + '</option>'
    ).join('') + '</select>';
  }

  const field = (label, input) => '<label class="ops-field"><span>' + esc(label) + '</span>' + input + '</label>';
  const input = (name, type, attributes = '') => '<input name="' + name + '" type="' + type + '" ' + attributes + '>';
  const tabs = () => ({
    chain: 'Value Chain',
    observer: t('Nhân viên', 'Observer'),
    manager: t('Quản lý', 'Manager'),
    scenarios: t('Kịch bản demo', 'Demo scenarios'),
  });
  const stageName = stage => ({
    pending: t('Chờ duyệt', 'Pending review'),
    staged: t('Đã duyệt · chờ phát hành', 'Approved · awaits publication'),
    rejected: t('Đã loại', 'Excluded'),
    published: t('Đã phát hành', 'Published'),
  })[stage];
  const conditionName = key => ({
    normal: t('Lịch chạy thông thường', 'Regular service'),
    disrupted: t('Có gián đoạn', 'Service disruption'),
    mismatch: t('Cần xác minh tuyến hoặc chiều', 'Route or direction uncertain'),
    verify: t('Không xác minh được số đếm', 'Counts could not be verified'),
  })[key] || '';

  function chainPage(data) {
    return '<div class="ops-hero">' +
      '<div><p class="ops-kicker">B4UBoard · MIS Track B</p><h1 tabindex="-1">' +
      esc(t('Từ số đếm tại cổng đến quyết định đi học', 'From gate observations to a travel decision')) + '</h1><p>' +
      esc(t('Sinh viên rời KTX Khu B cần chọn cổng và chuyến phù hợp trước khi đi bộ ra trạm. B4UBoard bổ sung lịch sử lên xe theo từng khung giờ vào quyết định đó.',
        'Students leaving Dormitory B choose a gate and trip before walking to the stop. B4UBoard adds window-specific boarding evidence to that choice.')) +
      '</p></div><div class="ops-chain-sample"><span>' + esc(t('Ca minh họa trong report', 'Report example')) +
      '</span><strong>07:00</strong><span>HCMUT · 10.000 đ · 12 ' + esc(t('phút đi bộ', 'min walking')) + '</span>' +
      button('case', t('Chạy ca mẫu', 'Run the example'), 'base', true) + '</div></div>' +
      '<section class="ops-section" aria-labelledby="ops-primary"><h2 id="ops-primary">' +
      esc(t('Value Chain dự kiến', 'Proposed value chain')) + '</h2><ol class="ops-chain">' +
      data.primary.map(item => '<li><h3>' + esc(item.label) + '</h3>' +
        (en() ? '' : '<p class="ops-meta">' + esc(item.framework) + '</p>') + '<p>' + esc(item.body) + '</p>' +
        (item.action ? button('tab', item.cta, item.action) : '') + '</li>').join('') +
      '</ol><h3 class="ops-support-title">' + esc(t('Hoạt động hỗ trợ', 'Support activities')) +
      '</h3><dl class="ops-support">' + data.support.map(([title, body]) =>
        '<div><dt>' + esc(title) + '</dt><dd>' + esc(body) + '</dd></div>').join('') + '</dl></section>' +
      '<div class="ops-two ops-section"><section class="ops-card"><h2>Planned Baseline</h2><p>' +
      esc(t('Quy trình dự kiến để đưa dịch vụ vào pilot. Rủi ro nằm ở khâu đối chiếu giữa lịch và ghi chép tại cổng.',
        'The intended launch workflow. Reconciliation between schedules and field notes can delay a usable release.')) +
      '</p><ol class="ops-steps">' + data.baseline.map(step => '<li>' + esc(step) + '</li>').join('') +
      '</ol><p class="ops-note">' +
      esc(t('Điều kiện triển khai gồm quyền tiếp cận KTX, người phụ trách và lịch đúng tuyến, cổng, chiều.',
        'Launch depends on dormitory access, clear ownership and matched route, gate and direction schedules.')) +
      '</p></section><section class="ops-card"><h2>To-Be</h2><p>' +
      esc(t('Ghép giới hạn của sinh viên với bản dữ liệu đã duyệt. Hệ thống giải thích điều kiện và lý do xếp hạng.',
        'Combine student constraints with the reviewed release, then explain eligibility and ranking.')) +
      '</p><ol class="ops-steps">' + data.toBe.map(step => '<li>' + esc(step) + '</li>').join('') +
      '</ol><p class="ops-note">' +
      esc(t('Tệp đã duyệt → Quy tắc so sánh → Hồ sơ hành trình có mã phiên bản.',
        'Reviewed file → Comparison rules → Versioned saved plan.')) +
      '</p></section></div>' +
      '<details class="ops-details"><summary>' + esc(t('Điều kiện triển khai và chỉ số pilot', 'Pilot feasibility and evaluation')) +
      '</summary><p>' + esc(t('Report ước tính nguồn lực pilot ba tháng là 11,53 triệu đồng, gồm 7,93 triệu đồng tiền mặt. Ngưỡng hòa vốn của kịch bản năm đầu là 211 sinh viên hoạt động mỗi tháng nếu mỗi người tiết kiệm 30 phút mỗi tháng và tiền vé giữ nguyên.',
        'The report estimates VND 11.53 million in resources for the three-month pilot, including VND 7.93 million in cash. The first-year base case breaks even at 211 monthly active students if each saves 30 minutes per month at the same fare.')) +
      '</p><p>' + esc(t('Quản lý theo dõi độ phủ cửa sổ, số lượt không lên được và các phản hồi có mã phiên bản. Pilot cần đo thêm thời gian cả chuyến và số người dùng lại trước khi quyết định mở rộng. Lợi thế dự kiến là dữ liệu địa phương được thu lại và kiểm duyệt qua nhiều ngày.',
        'Managers track window coverage, passengers left behind and versioned feedback. A field pilot would measure full-trip time and repeat use before expanding. The expected advantage comes from repeatedly collecting and reviewing local evidence.')) +
      '</p><p>' + esc(t('Rủi ro chính là sai tuyến hoặc chiều, thiếu quan sát và ít người dùng lại. Hàng duyệt giữ lại lý do loại, cổng thiếu mẫu hiện Chưa rõ, còn đội pilot theo dõi lượt sử dụng qua nhiều ngày.',
        'The main risks are route or direction mismatches, sparse evidence and low repeat use. Reviewers retain exclusion reasons, insufficient evidence displays Unknown, and the pilot tracks use across multiple days.')) +
      '</p></details>' +
      '<details class="ops-details"><summary>' + esc(t('Nguồn đối chiếu', 'References')) +
      '</summary><p>' + esc(t('Hướng dẫn Strategic Information Systems Analysis & Proposal Project, Track B. Report B4UBoard, Chương 2–6, Bảng 4.1, Bảng 5.1 và Phụ lục A.',
        'Strategic Information Systems Analysis & Proposal Project, Track B. B4UBoard report, Chapters 2–6, Tables 4.1 and 5.1, and Appendix A.')) +
      '</p><ul><li><a href="https://www.isc.hbs.edu/strategy/business-strategy/Pages/the-value-chain.aspx" target="_blank" rel="noopener noreferrer">Harvard Business School · The Value Chain</a></li>' +
      '<li><a href="https://csrc.nist.gov/glossary/term/role_based_access_control" target="_blank" rel="noopener noreferrer">NIST · Role-based access control</a></li>' +
      '<li><a href="https://service-manual.ons.gov.uk/data-visualisation/chart-types/line-chart" target="_blank" rel="noopener noreferrer">ONS · Line charts</a> · <a href="https://service-manual.ons.gov.uk/data-visualisation/chart-types/bar-charts" target="_blank" rel="noopener noreferrer">Bar charts</a></li></ul></details>';
  }

  function observationForm() {
    const release = office.readRelease();
    const routes = release.trips.filter(trip => trip.mode === 'bus')
      .map(trip => [trip.id, bus(trip.id) + ' · ' + gate(trip.gate)]);
    return '<section class="ops-card ops-section"><div class="ops-card-head"><div><h2>' +
      esc(t('Ghi nhận chuyến tại cổng', 'Record a departure')) + '</h2><p>' +
      esc(t('KTX Khu B · chiều đến HCMUT · ngày học · ', 'Dormitory B · toward HCMUT · teaching days · ') +
        release.window.join('–')) + '</p></div><div class="ops-actions">' +
      button('example', t('Nạp ca thường', 'Load regular sample'), 'normal') +
      button('example', t('Nạp ca cảnh báo', 'Load warning sample'), 'warning') + '</div></div>' +
      '<form id="ops-observation" novalidate><div class="ops-input-grid">' +
      field(t('Tuyến và cổng', 'Route and gate'), select('route', routes, 'R2')) +
      field(t('Ngày quan sát', 'Observation date'), input('date', 'date', 'max="' + DATE + '" required')) +
      field(t('Giờ xe chạy', 'Actual departure'), input('time', 'time', 'min="' + release.window[0] + '" max="06:44" required')) +
      field(t('Lượt thử lên xe', 'Boarding attempts'), input('attempts', 'number', 'min="1" step="1" inputmode="numeric" required')) +
      field(t('Lượt không lên được', 'Attempts left behind'), input('left', 'number', 'min="0" step="1" inputmode="numeric" required')) +
      field(t('Điều kiện quan sát', 'Observation conditions'), select('condition',
        ['normal', 'disrupted', 'mismatch'].map(key => [key, conditionName(key)]), 'normal')) +
      '</div>' + field(t('Ghi chú bất thường nếu có', 'Notes on unusual conditions'),
        '<textarea name="note" maxlength="300" rows="2"></textarea>') +
      '<p id="ops-error" class="ops-error" role="alert" hidden></p>' +
      '<div class="ops-actions"><button type="submit" class="mis-button is-primary">' +
      esc(t('Gửi người duyệt', 'Submit for review')) + '</button></div></form></section>';
  }

  function rowsTable(rows, mode) {
    if (!rows.length) return '<p class="ops-note">' + esc(t('Chưa có bản ghi trong phạm vi này.', 'No records match this view.')) + '</p>';
    const isHistory = mode === 'history';
    const headers = [t('Ngày, giờ', 'Date, time'), t('Cổng và tuyến', 'Gate and route'), t('Lượt thử', 'Attempts'),
      t('Không lên được', 'Left behind'), isHistory ? t('Trạng thái', 'Status') : t('Tỷ lệ', 'Share')];
    return '<div class="ops-table-wrap" tabindex="0" role="region" aria-label="' +
      esc(t('Bảng bản ghi quan sát', 'Observation records')) + '"><table><thead><tr>' +
      headers.map(text => '<th scope="col">' + esc(text) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(item => {
        const row = isHistory ? item.row : item;
        return '<tr data-obs="' + esc(row.id) + '"><td>' + esc(day(row.date)) + ' · ' + esc(row.time) +
          '</td><td>' + esc(gate(row.gate)) + ' · ' + esc(bus(row.route)) + '</td><td>' + number(row.attempts) +
          '</td><td>' + number(row.left) + '</td><td>' + (isHistory
            ? '<span class="ops-state" data-state="' + esc(item.stage) + '">' + esc(stageName(item.stage)) + '</span>' +
              (item.release || item.reason ? '<small>' + esc(item.release || conditionName(item.reason)) + '</small>' : '')
            : pct(row.left / row.attempts)) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function observerPage() {
    return heading(t('Nhập quan sát', 'Enter observations'),
      t('Ghi số lượt theo từng chuyến. Bản ghi hợp lệ vào hàng chờ để quản lý kiểm tra.',
        'Count attempts per departure. Valid records enter the manager’s review queue.')) +
      observationForm() + '<section class="ops-card ops-section"><h2>' +
      esc(t('Theo dõi bản ghi đã gửi', 'Track submissions')) + '</h2>' +
      rowsTable(office.queue().slice().reverse(), 'history') + '</section>';
  }

  const heading = (title, description) => '<div class="ops-heading"><h1 tabindex="-1">' + esc(title) +
    '</h1><p>' + esc(description) + '</p></div>';

  function filtersForm(report) {
    return '<form id="ops-filters" class="ops-filters"><p>' + esc(t('Bản đang phát hành', 'Public release')) +
      ' <strong>' + esc(report.active) + '</strong>' + (report.isDraft ? ' · ' + esc(t('Đang xem trước ', 'Previewing ')) +
        '<strong>' + esc(report.release.id) + '</strong>' : '') + '</p><div>' +
      field(t('Bộ dữ liệu', 'Dataset'), select('dataset', [
        ['released', t('Đã phát hành', 'Published')],
        ...(report.staged ? [['draft', t('Dự thảo đã duyệt', 'Approved draft')]] : []),
      ], report.isDraft ? 'draft' : 'released')) +
      field(t('Cổng', 'Gate'), select('gate', [['', t('Cả hai cổng', 'Both gates')], ['front', gate('front')], ['back', gate('back')]], filters.gate)) +
      field(t('Ngày quan sát', 'Observation day'), select('day', [
        ['', t('Toàn bộ ngày', 'All days')], ...report.days.map(date => [date, day(date)]),
      ], filters.day)) + '</div></form>';
  }

  function metric(label, value, detail, name) {
    return '<article class="ops-metric" data-metric="' + name + '"><h2>' + esc(label) + '</h2><strong>' +
      esc(value) + '</strong><span>' + esc(detail) + '</span></article>';
  }

  function metrics(report) {
    return '<div class="ops-metrics">' +
      metric(t('Cửa sổ đủ mẫu', 'Qualifying windows'), report.covered + '/' + report.groups.length,
        t('Từ 3 chuyến và 2 ngày học', 'At least 3 departures and 2 teaching days'), 'coverage') +
      metric(t('Không lên được xe', 'Left-behind share'), pct(report.rate),
        count(report.left, report.attempts) + ' ' + t('lượt', 'attempts'), 'risk') +
      metric(t('Chuyến quan sát', 'Observed departures'), number(report.departures),
        t('Trong bộ lọc đang xem', 'Within current filters'), 'departures') +
      metric(t('Chờ duyệt', 'Pending review'), number(report.pending),
        report.staged + ' ' + t('bản ghi đã duyệt, chờ phát hành', 'approved rows awaiting publication'), 'pending') +
      '</div>';
  }

  function exceptions(report) {
    const issues = report.groups.filter(group => !group.known || group.rate >= ALERT_RATE);
    const lines = issues.map(group => {
      const name = gate(group.trip.gate) + ' · ' + bus(group.trip.id);
      const cause = group.known ? pct(group.rate) + ' · ' +
        t('ưu tiên theo dõi lượt kế tiếp', 'prioritise a follow-up observation')
        : filters.day ? t('xem toàn bộ ngày để đánh giá độ phủ', 'view all days to assess coverage')
          : t('thiếu mẫu, cần bổ sung ngày hoặc chuyến', 'insufficient evidence; collect another day or departure');
      return '<li><strong>' + esc(name) + '</strong><span>' + esc(cause) + '</span></li>';
    }).join('');
    return '<section class="ops-alert" data-alert-count="' + issues.length + '"><div><h2>' +
      esc(t('Ưu tiên xử lý', 'Review priorities')) + '</h2><p>' +
      esc(t('Ngưỡng cảnh báo minh họa từ ', 'Illustrative alert threshold from ') + pct(ALERT_RATE)) +
      '</p></div>' + (lines ? '<ul>' + lines + '</ul>' : '<p>' + esc(t('Các cửa sổ đủ mẫu và dưới ngưỡng.', 'Qualifying windows are below the threshold.')) + '</p>') +
      '</section>';
  }

  function charts(report) {
    return '<div class="ops-two ops-section"><figure class="ops-card"><h2>' +
      esc(t('Tỷ lệ theo ngày', 'Daily left-behind share')) + '</h2>' +
      (report.trend.length ? '<canvas id="ops-trend" role="img" aria-label="' + esc(report.trend.map(point =>
        day(point.date) + ' ' + pct(point.rate) + ' · ' + count(point.left, point.attempts)
      ).join(', ')) + '"></canvas>' : '<p class="ops-note">' + esc(t('Chưa có mẫu.', 'No observations.')) + '</p>') +
      '<figcaption>' + esc(t('Mỗi điểm là lượt không lên được chia cho tổng lượt thử của ngày đó.',
        'Each point divides left-behind attempts by all attempts on that observation day.')) +
      '</figcaption></figure><figure class="ops-card"><h2>' + esc(t('So sánh theo cổng', 'Compare gates')) +
      '</h2><div class="ops-bars">' + report.groups.map(group => '<div class="ops-bar" data-gate="' + esc(group.trip.gate) +
        '"><div><strong>' + esc(gate(group.trip.gate) + ' · ' + bus(group.trip.id)) + '</strong><span>' +
        esc(pct(group.rate)) + ' · ' + count(group.left, group.attempts) + '</span></div><div class="ops-bar-track">' +
        '<i style="width:' + ((group.rate || 0) * 100).toFixed(4) + '%"></i></div></div>').join('') +
      '<div class="ops-bar-ticks"><span>0%</span><span>50%</span><span>100%</span></div></div><figcaption>' +
      esc(t('KPI, biểu đồ và bảng dùng chung các bản ghi trong bộ lọc.',
        'KPIs, charts and details share the same filtered observations.')) +
      '</figcaption></figure></div>';
  }

  function drawTrend(canvas, trend) {
    const context = canvas.getContext?.('2d');
    if (!context) return;
    const style = getComputedStyle(canvas);
    const gridColor = style.getPropertyValue('--ops-line').trim();
    const labelColor = style.getPropertyValue('--ops-muted').trim();
    const seriesColor = style.getPropertyValue('--ops-blue').trim();
    const width = canvas.clientWidth || 310;
    const height = 172;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.scale(scale, scale);
    const left = 42, right = 12, top = 18, bottom = height - 28;
    const max = Math.max(0.2, Math.ceil(Math.max(...trend.map(point => point.rate || 0)) * 5) / 5);
    const start = Date.parse(trend[0].date), end = Date.parse(trend.at(-1).date);
    const points = trend.map(point => ({...point, x: left + (end === start ? 0.5 :
      (Date.parse(point.date) - start) / (end - start)) * (width - left - right),
      y: bottom - (point.rate / max) * (bottom - top)}));
    context.font = '11px system-ui, sans-serif';
    context.textAlign = 'right';
    for (let step = 0; step <= 4; step += 1) {
      const y = bottom - step * (bottom - top) / 4;
      context.strokeStyle = gridColor;
      context.beginPath(); context.moveTo(left, y); context.lineTo(width - right, y); context.stroke();
      context.fillStyle = labelColor;
      context.fillText(pct(step * max / 4), left - 6, y + 4);
    }
    context.strokeStyle = seriesColor; context.lineWidth = 2;
    context.beginPath();
    points.forEach((point, index) => {
      if (!index || Date.parse(point.date) - Date.parse(points[index - 1].date) > 86400000)
        context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.stroke();
    context.textAlign = 'center';
    const labelEvery = Math.ceil(points.length / Math.max(2, Math.floor((width - left) / 50)));
    points.forEach((point, index) => {
      context.fillStyle = seriesColor;
      context.beginPath(); context.arc(point.x, point.y, 3.8, 0, Math.PI * 2); context.fill();
      if (index % labelEvery === 0) {
        context.fillStyle = labelColor;
        context.fillText(day(point.date), Math.max(20, Math.min(width - 20, point.x)), height - 8);
      }
    });
  }

  function reviewQueue(report) {
    const outstanding = report.queue.filter(item => ['pending', 'staged'].includes(item.stage));
    const head = '<section class="ops-card ops-section" id="ops-review"><div class="ops-card-head"><div><h2>' +
      esc(t('Bàn duyệt và phát hành', 'Review and publication')) + '</h2><p>' +
      esc(t('Duyệt từng bản ghi, xem dự thảo, rồi phát hành để cập nhật hai màn sinh viên.',
        'Review individual rows, preview the draft, then publish to update both student screens.')) + '</p></div>' +
      (report.staged ? '<div class="ops-actions">' +
        button('preview', t('Xem dự thảo', 'Preview draft'), '', false) +
        button('publish', t('Phát hành bản đã duyệt', 'Publish approved release'), '', true) + '</div>' : '') + '</div>';
    const cards = outstanding.map(item => {
      const row = item.row;
      return '<article class="ops-review-row" data-review-id="' + esc(row.id) + '"><div><p class="ops-meta">' +
        esc(row.id) + ' · ' + esc(day(row.date, true)) + ' · ' + esc(row.time) + '</p><h3>' +
        esc(gate(row.gate) + ' · ' + bus(row.route)) + ' <small>' + count(row.left, row.attempts) + ' · ' +
        pct(row.left / row.attempts) + '</small></h3><p>' +
        esc(conditionName(item.condition) + (item.note ? ' · ' + item.note : '')) +
        '</p><span class="ops-state" data-state="' + esc(item.stage) + '">' + esc(stageName(item.stage)) + '</span></div>' +
        '<form class="ops-review-actions" data-review-form="' + esc(row.id) + '">' +
        (item.stage === 'pending' && item.condition === 'normal'
          ? '<button type="submit" class="mis-button is-primary" name="review" value="approve">' +
            esc(t('Duyệt bản ghi', 'Approve record')) + '</button>' : '') +
        field(t('Lý do nếu loại', 'Reason for exclusion'), select('reason', [
          ['', t('Chọn lý do', 'Select a reason')], ...['disrupted', 'mismatch', 'verify'].map(key => [key, conditionName(key)]),
        ], item.condition === 'normal' ? '' : item.condition)) +
        '<button type="submit" class="mis-button" name="review" value="reject">' +
        esc(t('Loại bản ghi', 'Exclude record')) + '</button></form></article>';
    }).join('');
    return head + (cards || '<p class="ops-note">' + esc(t('Hàng chờ đã xử lý xong.', 'The review queue is clear.')) + '</p>') +
      '<div class="ops-actions">' + button('student', t('Mở so sánh trên bản đã phát hành', 'Open comparison with public release')) +
      button('forecast', t('Mở Dự báo lên xe', 'Open Boarding Forecast')) + '</div></section>';
  }

  function feedbackSummary(data) {
    const { tests, outcomes } = office.feedback();
    const completed = tests.filter(record => record.result === 'complete').length;
    const live = outcomes.filter(record => !record.scenario);
    const left = live.filter(record => record.result === 'missed').length;
    const last = tests.slice(-6).reverse().map(test => '<li><strong>' +
      esc(data.cases.find(item => item.id === test.caseId)?.title || test.caseId) + '</strong> · ' +
      esc(test.result === 'complete' ? t('Hoàn thành', 'Completed') : t('Gặp vướng', 'Blocked')) +
      ' · ' + esc(test.release) + (test.comment ? '<p>' + esc(test.comment) + '</p>' : '') + '</li>').join('');
    return '<section class="ops-card ops-section"><div class="ops-card-head"><div><h2>' +
      esc(t('Phản hồi pilot mô phỏng', 'Simulated pilot feedback')) + '</h2><p>' +
      esc(t('Góp ý thao tác và kết quả chuyến đã lưu để rà soát bản dữ liệu tiếp theo.',
        'Use test feedback and saved-trip outcomes when reviewing the next release.')) + '</p></div>' +
      ((tests.length || outcomes.length) ? button('export', t('Tải phản hồi JSON', 'Download feedback JSON')) : '') +
      '</div><dl class="ops-feedback-counts"><div><dt>' + esc(t('Ca demo hoàn thành', 'Completed demo tests')) +
      '</dt><dd>' + completed + '/' + tests.length + '</dd></div><div><dt>' +
      esc(t('Không lên được trong báo cáo từ bản phát hành', 'Left behind in reports from public releases')) +
      '</dt><dd>' + left + '/' + live.length + '</dd></div></dl>' + (last ? '<ul class="ops-feedback-list">' + last +
      '</ul>' : '<p class="ops-note">' + esc(t('Chưa có góp ý thao tác.', 'No test feedback yet.')) + '</p>') + '</section>';
  }

  function databaseDetails() {
    const db = office.database();
    if (!db) return '';
    const tables = [
      ['routes', t('Tuyến', 'Routes')], ['windows', t('Khung quan sát', 'Boarding windows')],
      ['observations', t('Bản ghi quan sát', 'Observations')], ['releases', t('Bản phát hành', 'Published versions')],
      ['journeys', t('Hành trình đang lưu', 'Saved journeys')], ['feedback', t('Phản hồi', 'Feedback entries')],
      ['trip_reports', t('Báo cáo chuyến đi', 'Trip reports')],
    ];
    const actions = {
      submit: t('Gửi quan sát', 'Submit observation'), approve: t('Duyệt', 'Approve'),
      reject: t('Loại', 'Exclude'), publish: t('Phát hành', 'Publish'),
    };
    return '<details class="ops-details ops-db-audit" id="ops-database"><summary>' +
      esc(t('Cơ sở dữ liệu và lịch sử duyệt', 'Database and review history')) + '</summary><p>' +
      esc(t('Số bản ghi truy vấn từ SQLite. Mỗi bản phát hành liên kết đến đúng tập quan sát đã duyệt.',
        'Record counts are queried from SQLite. Each release links to its reviewed set of observations.')) + '</p>' +
      '<dl class="ops-db-counts">' + tables.map(([key, label]) => '<div><dt>' + esc(label) + '</dt><dd>' +
        number(db.counts[key]) + '</dd></div>').join('') + '</dl>' +
      '<p><strong>' + esc(t('Bản công bố theo cổng', 'Published sample by gate')) + '</strong> ' +
      db.totals.map(row => esc(gate(row.gate_id) + ' ' + count(row.left_behind, row.attempts))).join(' · ') + '</p>' +
      (db.audit.length ? '<ol class="ops-db-log">' + db.audit.map(event => '<li>' +
        esc(new Date(event.at).toLocaleString(language()) + ' · ' + actions[event.action] + ' · ' +
        (event.observation || event.release)) + '</li>').join('') + '</ol>' :
        '<p class="ops-note">' + esc(t('Chưa có thao tác duyệt mới trong ca demo.', 'No review actions in this demo yet.')) + '</p>') +
      '</details>';
  }

  function draftImpact(report) {
    if (!report.isDraft) return '';
    const published = office.report({dataset: 'released'});
    const draft = office.report({dataset: 'draft'});
    const points = new Intl.NumberFormat(language(), {signDisplay: 'exceptZero', maximumFractionDigits: 1});
    const cards = draft.groups.map(group => {
      const before = published.groups.find(item => item.trip.id === group.trip.id);
      const delta = before.known && group.known ? (group.rate - before.rate) * 100 : null;
      const direction = delta > 0 ? 'increase' : delta < 0 ? 'decrease' : 'stable';
      const cell = (release, item) => '<div><dt>' + esc(release.id) + '</dt><dd>' +
        esc(item.known ? pct(item.rate) : t('Chưa đủ mẫu', 'Insufficient evidence')) +
        '<small>' + esc(count(item.left, item.attempts)) + '</small>' +
        (item.known ? '<div class="ops-impact-meter" aria-hidden="true"><i style="--observed-share:' +
          (item.rate * 100).toFixed(2) + '%"></i></div>' : '') + '</dd></div>';
      return '<article class="ops-impact-route" data-direction="' + direction + '"><h3>' +
        esc(gate(group.trip.gate) + ' · ' + bus(group.trip.id)) +
        '</h3><dl class="ops-impact-stats">' + cell(published.release, before) + cell(draft.release, group) +
        '</dl>' + (delta === null ? '' : '<p class="ops-impact-delta" data-direction="' + direction +
        '">' + esc(points.format(delta) + t(' điểm phần trăm', ' percentage points')) + '</p>') + '</article>';
    }).join('');
    return '<section class="ops-impact ops-section" aria-labelledby="ops-impact-title"><header><h2 id="ops-impact-title">' +
      esc(t('Tác động nếu phát hành', 'Impact if published')) + '</h2><p>' +
      esc(t('So cùng khung giờ, toàn bộ ngày quan sát tại mỗi cổng, trước và sau khi thêm các bản ghi đã duyệt.',
        'Compare the same time window and all observation days at each gate, before and after adding approved records.')) +
      '</p></header><div class="ops-impact-grid">' + cards + '</div></section>';
  }

  function managerPage(data, report) {
    return heading(t('Điều hành dữ liệu lên xe', 'Boarding data operations'),
      t('Theo dõi cổng thiếu mẫu hoặc có tỷ lệ cao, kiểm tra bản ghi rồi quyết định phát hành.',
        'Identify sparse or high-risk gates, review the records and decide whether to publish.')) +
      filtersForm(report) + metrics(report) + draftImpact(report) + exceptions(report) + databaseDetails() + reviewQueue(report) + charts(report) +
      '<section class="ops-card ops-section"><h2>' + esc(t('Bản ghi dùng để tính KPI', 'Observations behind the KPIs')) +
      '</h2>' + rowsTable(report.rows, 'report') + '</section>' + feedbackSummary(data);
  }

  function scenariosPage(data) {
    return heading(t('Kiểm thử bằng tình huống', 'Scenario-based testing'),
      t('Thử từ góc nhìn người dùng, đối chiếu kết quả dự kiến rồi ghi lại điểm vướng.',
        'Act as a user, check the expected result, then record what caused difficulty.')) +
      '<ol class="ops-cases ops-section">' + data.cases.map(item => '<li><h2>' + esc(item.title) + '</h2><p>' +
        esc(item.steps) + '</p><p><strong>' + esc(t('Kết quả cần thấy', 'Expected result')) + '</strong> ' +
        esc(item.expected) + '</p>' + button('scenario', t('Mở tình huống', 'Open scenario'), item.action) +
        '</li>').join('') + '</ol>' +
      '<section class="ops-card ops-section"><h2>' + esc(t('Góp ý sau khi thử', 'Feedback after testing')) +
      '</h2><form id="ops-feedback" novalidate><div class="ops-input-grid">' +
      field(t('Tình huống', 'Scenario'), select('caseId', data.cases.map(item => [item.id, item.title]), data.cases[0].id)) +
      field(t('Kết quả thao tác', 'Task result'), select('result', [
        ['complete', t('Hoàn thành', 'Completed')], ['blocked', t('Gặp vướng', 'Blocked')],
      ], 'complete')) + '</div>' +
      field(t('Điểm vướng hoặc góp ý', 'Comments or friction points'), '<textarea name="comment" rows="3" maxlength="300"></textarea>') +
      '<div class="ops-actions"><button class="mis-button is-primary" type="submit">' +
      esc(t('Gửi góp ý', 'Save feedback')) + '</button></div></form></section>';
  }

  function render() {
    navButton.querySelector('span').textContent = t('Vận hành MIS', 'MIS operations');
    if (root.dataset.view !== 'operations') return;
    observer?.disconnect();
    redrawTrend = null;
    const data = window.B4UMISTrackB(en());
    const staff = view === 'manager' || view === 'observer';
    const report = view === 'manager' ? office.report(filters) : null;
    const body = staff && (loading || !office.ready())
      ? '<p role="status" class="ops-card">' + esc(loading ? t('Đang đọc cơ sở dữ liệu…', 'Reading the database…')
        : messages().network) + '</p>'
      : view === 'observer' ? observerPage() : report ? managerPage(data, report)
      : view === 'scenarios' ? scenariosPage(data) : chainPage(data);
    panel.innerHTML = '<nav class="ops-tabs" aria-label="' + esc(t('Khu vực prototype', 'Prototype areas')) +
      '">' + Object.entries(tabs()).map(([id, label]) => '<button type="button" class="mis-button" data-ops="tab" data-value="' +
        id + '" aria-pressed="' + (view === id) + '">' + esc(label) + '</button>').join('') +
      '</nav><div class="ops-db-status" data-connected="' + office.connected() + '"><p><strong>SQLite</strong> · ' +
      esc(office.connected() ? t('Đã kết nối', 'Connected') : t('Mất kết nối', 'Disconnected')) + ' · ' +
      esc(t('Vai trò demo', 'Demo roles')) + '</p>' + button('sync', t('Đồng bộ', 'Refresh')) +
      '</div><p class="ops-message" role="status" tabindex="-1"' + (message ? '' : ' hidden') + '>' +
      (message ? esc(message) : '') + '</p>' + body;
    const canvas = panel.querySelector('#ops-trend');
    if (canvas) {
      redrawTrend = () => drawTrend(canvas, report.trend);
      redrawTrend();
      if (window.ResizeObserver) {
        observer = new ResizeObserver(redrawTrend);
        observer.observe(canvas);
      }
    }
  }

  async function synchronize() {
    const id = ++navigation;
    const staff = view === 'observer' || view === 'manager';
    office.setRole(staff ? view : 'student');
    loading = staff;
    render();
    const result = await office.refresh();
    if (id !== navigation || root.dataset.view !== 'operations') return;
    loading = false;
    if (!result.ok) message = messages()[result.code] || messages().network;
    render();
  }

  async function open(name) {
    if (name === 'student') { window.B4UMISStudent.open('decision'); return; }
    view = name;
    message = null;
    if (root.dataset.view !== 'operations') window.BBoardIntegrated.show('operations');
    else await synchronize();
    main.scrollTop = 0;
    panel.querySelector('h1')?.focus({preventScroll: true});
  }

  const messages = () => ({
    network: t('Chưa đọc được SQLite. Kiểm tra cửa sổ chạy B4UBoard rồi bấm Đồng bộ.',
      'SQLite is unavailable. Check the B4UBoard server and refresh.'),
    database: t('SQLite đang bận. Thử đồng bộ lại.', 'SQLite is busy. Refresh and try again.'),
    session: t('Tải lại trang để mở phiên demo mới.', 'Reload to open a new demo session.'),
    stale: t('Hàng chờ đã thay đổi. Kiểm tra dữ liệu vừa đồng bộ rồi phát hành lại.',
      'The queue changed. Review the refreshed data before publishing.'),
    route: t('Chọn đúng tuyến và cổng.', 'Choose a supported route and gate.'),
    date: t('Chọn ngày học trong bốn tuần gần nhất của ca mô phỏng.', 'Choose a teaching day within the last four demo teaching weeks.'),
    time: t('Giờ xe phải thuộc khung 06:30 đến trước 06:45.', 'Departures must fall within 06:30 to before 06:45.'),
    attempts: t('Nhập số lượt thử lên xe lớn hơn 0.', 'Enter a positive whole number of attempts.'),
    left: t('Số lượt không lên được phải từ 0 đến tổng lượt thử.', 'Left-behind attempts must be between zero and the number of attempts.'),
    condition: t('Chọn điều kiện quan sát.', 'Choose the observation conditions.'),
    note: t('Ghi lý do để người duyệt xác minh ca bất thường.', 'Describe the unusual condition for the reviewer.'),
    duplicate: t('Đã có bản ghi cùng tuyến, ngày và giờ xe chạy.', 'This route, date and departure are already recorded.'),
    permission: t('Quyền hiện tại không thực hiện được thao tác này.', 'This role cannot perform that action.'),
    invalid: t('Tệp không qua kiểm tra. Hãy rà bản ghi trước khi thử lại.', 'The file did not pass validation. Check the records before retrying.'),
    noDraft: t('Cần duyệt ít nhất một bản ghi để phát hành.', 'Approve at least one observation before publishing.'),
    reason: t('Chọn lý do loại bản ghi.', 'Select a reason to exclude this record.'),
    missing: t('Bản ghi đã được xử lý. Mở lại hàng chờ để xem trạng thái.', 'The record has been handled. Refresh the review queue.'),
    exception: t('Ca bất thường cần được loại khỏi mẫu so sánh.', 'This unusual condition must be excluded from the comparable sample.'),
    feedback: t('Chọn tình huống và kết quả thao tác.', 'Choose the scenario and its test result.'),
  });

  function status(text) {
    message = text;
    render();
    panel.querySelector('.ops-message').focus({preventScroll: true});
  }

  function fill(example) {
    const form = panel.querySelector('#ops-observation');
    if (!form || !EXAMPLES[example]) return;
    for (const [key, value] of Object.entries(EXAMPLES[example])) {
      form.elements.namedItem(key).value = value;
    }
    clearError(form);
    form.elements.date.focus({preventScroll: true});
  }

  function clearError(form) {
    const invalid = form.querySelector('[aria-invalid="true"]');
    invalid?.removeAttribute('aria-invalid');
    invalid?.removeAttribute('aria-describedby');
    form.querySelector('#ops-error').hidden = true;
  }

  function exportFeedback() {
    const data = office.feedback();
    if (!data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'B4UBoard_Pilot_Feedback.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  panel.addEventListener('click', async event => {
    const control = event.target.closest('[data-ops]');
    if (!control) return;
    const value = control.dataset.value;
    switch (control.dataset.ops) {
      case 'tab': open(value); break;
      case 'sync':
        message = null;
        await synchronize();
        break;
      case 'case': window.B4UMISStudent.open('decision', value); break;
      case 'student': window.B4UMISStudent.open('decision'); break;
      case 'forecast': window.B4UMISStudent.open('forecast'); break;
      case 'example': fill(value); break;
      case 'scenario':
        if (value.startsWith('example-')) { await open('observer'); fill(value.slice(8)); }
        else if (value.startsWith('case-')) window.B4UMISStudent.open('decision', value.slice(5));
        else window.B4UMISStudent.open('journey');
        break;
      case 'preview':
        filters = {gate: '', day: '', dataset: 'draft'};
        status(t('Đang xem chỉ số của tệp dự thảo.', 'Previewing the draft release.'));
        main.scrollTop = 0;
        break;
      case 'publish': {
        control.disabled = true;
        const result = await office.publish();
        if (view !== 'manager' || root.dataset.view !== 'operations') return;
        if (result.ok) filters = {gate: '', day: '', dataset: 'released'};
        status(result.ok ? t('Đã phát hành ', 'Published ') + result.release : messages()[result.code] || messages().invalid);
        main.scrollTop = 0;
        break;
      }
      case 'export': exportFeedback(); break;
    }
  });

  panel.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    if (form.dataset.pending) return;
    form.dataset.pending = 'true';
    const pageAtSubmit = view;
    const values = Object.fromEntries(new FormData(form));
    const submitters = [...form.querySelectorAll('button[type="submit"]')];
    submitters.forEach(button => { button.disabled = true; });
    const stillOpen = () => view === pageAtSubmit && root.dataset.view === 'operations' && form.isConnected;
    if (form.id === 'ops-observation') {
      clearError(form);
      const result = await office.submit(values);
      if (!stillOpen()) return;
      if (result.ok) {
        status(t('Đã ghi vào SQLite. ', 'Saved to SQLite. ') + result.id + t(' đang chờ duyệt.', ' is awaiting review.'));
        return;
      }
      const error = form.querySelector('#ops-error');
      error.textContent = messages()[result.code] || messages().invalid;
      error.hidden = false;
      const invalid = form.elements.namedItem(result.field);
      invalid?.setAttribute('aria-invalid', 'true');
      invalid?.setAttribute('aria-describedby', 'ops-error');
      invalid?.focus();
    } else if (form.dataset.reviewForm) {
      const result = await office.review(form.dataset.reviewForm, event.submitter?.value, values.reason);
      if (!stillOpen()) return;
      const label = result.stage === 'staged' ? t('Đã duyệt ', 'Approved ') : t('Đã loại ', 'Excluded ');
      status(result.ok ? label + result.id : messages()[result.code] || messages().invalid);
    } else if (form.id === 'ops-feedback') {
      const result = await office.addFeedback(values);
      if (!stillOpen()) return;
      status(result.ok ? t('Đã lưu phản hồi vào SQLite.', 'Feedback saved to SQLite.') : messages()[result.code] || messages().invalid);
    }
    delete form.dataset.pending;
    submitters.forEach(button => { button.disabled = false; });
  });

  panel.addEventListener('change', event => {
    if (event.target.form?.id !== 'ops-filters') return;
    const name = event.target.name;
    filters = Object.fromEntries(new FormData(event.target.form));
    if (name !== 'day') filters.day = '';
    message = null;
    render();
    panel.querySelector('#ops-filters select[name="' + name + '"]')?.focus({preventScroll:true});
  });

  const routeObserver = new MutationObserver(() => {
    if (root.dataset.view === 'operations') synchronize();
    else {
      navigation += 1;
      office.setRole('student');
      observer?.disconnect();
      redrawTrend = null;
    }
  });
  routeObserver.observe(root, {attributes:true, attributeFilter:['data-view']});
  document.addEventListener('bboard:language', render);
  render();
})();
