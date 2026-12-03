
(() => {
  'use strict';
  const lang = () => window.BBoardLocale?.getLanguage?.() || 'vi';
  const labels = {
    vi: ['Giờ đến dự kiến', 'Vào lớp', 'Trước giờ', 'Sau giờ'],
    en: ['Estimated arrival', 'Class starts', 'Before class', 'After class'],
    ja: ['到着予定時刻', '授業開始', '開始前', '開始後'],
    'zh-CN': ['预计到达', '开始上课', '上课前', '上课后'],
    ko: ['예상 도착', '수업 시작', '시작 전', '시작 후'],
  };

  const minutes = time => {
    const match = /^(\d\d):(\d\d)$/.exec(time);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const clock = n => String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' +
    String(n % 60).padStart(2, '0') + (n >= 1440 ? ' +1' : '');
  const escape = value => String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);

  function arrivalTimeline(first, backup, classTime, name) {
    const deadline = minutes(classTime);
    const trips = [first, backup];
    if (!backup || deadline === null ||
      trips.some(trip => !Number.isFinite(trip.earliest) || !Number.isFinite(trip.latest))) return '';
    const low = Math.min(first.earliest, backup.earliest, deadline) - 2;
    const high = Math.max(first.latest, backup.latest, deadline) + 2;
    const position = value => ((value - low) * 100 / (high - low)).toFixed(2) + '%';
    const [title, classStart, before, after] = labels[lang()] || labels.en;
    const target = classStart + ' ' + clock(deadline);
    const rows = trips.map(trip => {
      const start = position(trip.earliest);
      const width = ((trip.latest - trip.earliest) * 100 / (high - low)).toFixed(2) + '%';
      const range = clock(trip.earliest) + '–' + clock(trip.latest);
      return '<div class="campus-time-row"><div class="campus-time-name"><strong>' + escape(name(trip.id)) +
        '</strong><span>' + escape(range) + '</span></div><div class="campus-time-run" aria-hidden="true">' +
        '<i class="campus-time-window" style="--arrival-start:' + start + ';--arrival-width:' + width + '"></i></div></div>';
    }).join('');
    return '<figure class="campus-time" style="--deadline:' + position(deadline) + '"><figcaption><strong>' +
      escape(title) + '</strong><span class="campus-time-deadline">' + escape(target) +
      '</span></figcaption>' + rows + '<div class="campus-time-axis" aria-hidden="true"><span>' +
      escape(before) + '</span><span>' + escape(after) + '</span></div></figure>';
  }

  window.B4UCampusMotion = Object.freeze({arrivalTimeline});

  function icon(name) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#' + name + '"></use></svg>';
  }

  function mountHomeArt() {
    const photo = document.querySelector('#bboard-home .b4home-picture');
    const copy = document.querySelector('#bboard-home .b4mis-hero-copy');
    if (!photo || !copy || copy.querySelector('.campus-sample')) return;
    const rail = document.createElement('div');
    rail.className = 'campus-rail';
    rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = '<i class="campus-rail-stop"></i><i class="campus-rail-bus">' + icon('lu-bus') +
      '</i><i class="campus-rail-stop"></i>';
    photo.append(rail);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'campus-sample';
    button.setAttribute('data-bbx-translated', '');
    button.setAttribute('data-v231-localized', '');
    button.innerHTML = '<span></span>' + icon('lu-arrow-right');
    const setCopy = () => {
      button.querySelector('span').textContent = window.B4UMISCopy?.('sample', lang()) || '07:00 demo';
    };
    button.addEventListener('click', () => {
      window.B4UMISStudent?.open('decision', 'base');
      document.querySelector('#mis-studio h1')?.focus({preventScroll: true});
    });
    copy.append(button);
    document.getElementById('bboard-home').classList.add('campus-motion-ready');
    setCopy();
    document.addEventListener('bboard:language', setCopy);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountHomeArt, {once: true});
  else mountHomeArt();
})();
