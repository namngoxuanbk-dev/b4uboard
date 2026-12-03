(() => {
  'use strict';

  const loginForm = document.getElementById('bbl-form');
  if (!loginForm || !window.BBoardLogin || !window.B4UProfile) return;

  const key = 'b4uboard-demo-profile-v1';
  const campuses = Array.from(document.querySelectorAll('[data-bbl-destination]'), node => node.dataset.bblDestination);
  const labels = {
    vi: ['Tạo tài khoản demo', 'Mở hồ sơ demo', 'Chỉnh hồ sơ', 'Tên hiển thị', 'Trường đến',
      'Hồ sơ được lưu trên trình duyệt này. Bạn có thể mở lại mà không cần mật khẩu.', 'Lưu và bắt đầu', 'Quay lại', 'Hãy nhập tên hiển thị.', 'Trình duyệt chưa cho phép lưu hồ sơ.'],
    en: ['Create demo account', 'Open demo profile', 'Edit profile', 'Display name', 'Campus',
      'This profile is saved in this browser. You can reopen it without a password.', 'Save and continue', 'Back', 'Enter a display name.', 'This browser could not save the profile.'],
    ja: ['デモアカウントを作成', 'デモプロフィールを開く', 'プロフィールを編集', '表示名', '大学',
      'このブラウザーに保存され、パスワードなしで開けます。', '保存して続ける', '戻る', '表示名を入力してください。', 'このブラウザーに保存できませんでした。'],
    'zh-CN': ['创建演示账户', '打开演示资料', '编辑资料', '显示名称', '学校',
      '资料保存在当前浏览器中，再次打开无需密码。', '保存并继续', '返回', '请输入显示名称。', '此浏览器无法保存资料。'],
    ko: ['데모 계정 만들기', '데모 프로필 열기', '프로필 수정', '표시 이름', '학교',
      '이 브라우저에 프로필이 저장되며 비밀번호 없이 다시 열 수 있습니다.', '저장하고 계속', '돌아가기', '표시 이름을 입력하세요.', '이 브라우저에서 프로필을 저장할 수 없습니다.'],
  };
  const text = () => labels[window.BBoardLocale?.getLanguage?.()] || labels.vi;

  function readProfile() {
    try {
      const profile = JSON.parse(localStorage.getItem(key));
      return typeof profile?.name === 'string' && profile.name.trim() && profile.name.length <= 60
        && campuses.includes(profile.campus) ? profile : null;
    } catch {
      return null;
    }
  }

  const panel = document.createElement('div');
  panel.className = 'bbl-demo-profile';
  panel.setAttribute('data-bbx-translated', '');
  panel.setAttribute('data-v231-localized', '');
  panel.innerHTML = '<button type="button" data-profile-edit></button><button type="button" data-profile-open hidden></button>';
  loginForm.after(panel);

  const dialog = document.createElement('dialog');
  dialog.className = 'bbl-profile-dialog';
  dialog.setAttribute('aria-labelledby', 'bbl-profile-title');
  dialog.setAttribute('aria-describedby', 'bbl-profile-note');
  dialog.setAttribute('data-bbx-translated', '');
  dialog.setAttribute('data-v231-localized', '');
  dialog.innerHTML = `<form>
    <h2 id="bbl-profile-title"></h2>
    <p id="bbl-profile-note"></p>
    <label><span data-profile-name-label></span><input name="displayName" autocomplete="nickname" maxlength="60" required autofocus></label>
    <label><span data-profile-campus-label></span><select name="campus"></select></label>
    <p role="alert" data-profile-error hidden></p>
    <div class="bbl-profile-actions"><button type="button" data-profile-back></button><button type="submit"></button></div>
  </form>`;
  panel.after(dialog);

  const edit = panel.querySelector('[data-profile-edit]');
  const open = panel.querySelector('[data-profile-open]');
  const form = dialog.querySelector('form');
  const name = form.elements.displayName;
  const campus = form.elements.campus;
  const error = dialog.querySelector('[data-profile-error]');
  for (const code of campuses) campus.add(new Option(code, code));

  function updateLabels() {
    const [create, reopen, change, display, school, note, save, back] = text();
    const saved = readProfile();
    edit.textContent = saved ? change : create;
    open.textContent = saved ? reopen + ' · ' + saved.name : reopen;
    open.hidden = !saved;
    dialog.querySelector('h2').textContent = saved ? change : create;
    dialog.querySelector('#bbl-profile-note').textContent = note;
    dialog.querySelector('[data-profile-name-label]').textContent = display;
    dialog.querySelector('[data-profile-campus-label]').textContent = school;
    dialog.querySelector('[data-profile-back]').textContent = back;
    form.querySelector('[type="submit"]').textContent = save;
  }

  function enter(profile) {
    window.BBoardLogin.selectCampus(profile.campus);
    window.B4UProfile.startGuest(profile.campus);
    window.B4UProfile.update({fullName: profile.name});
    window.BBoardLogin.loginAsDemo();
  }

  edit.addEventListener('click', () => {
    const saved = readProfile();
    name.value = saved?.name || '';
    campus.value = saved?.campus || document.querySelector('[data-bbl-destination][aria-pressed="true"]')?.dataset.bblDestination || campuses[0];
    error.hidden = true;
    name.setCustomValidity('');
    dialog.showModal();
  });
  open.addEventListener('click', () => {
    const saved = readProfile();
    if (saved) enter(saved);
    else updateLabels();
  });
  dialog.querySelector('[data-profile-back]').addEventListener('click', () => dialog.close());
  name.addEventListener('input', () => name.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const profile = {name: name.value.trim(), campus: campus.value};
    if (!profile.name) {
      name.setCustomValidity(text()[8]);
      name.reportValidity();
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(profile));
    } catch {
      error.textContent = text()[9];
      error.hidden = false;
      return;
    }
    dialog.close();
    updateLabels();
    enter(profile);
  });
  document.addEventListener('bboard:language', updateLabels);
  window.addEventListener('storage', event => { if (event.key === key) updateLabels(); });
  updateLabels();
})();
