(() => {
  'use strict';

  const legacy = document.getElementById('bbl-form');
  if (!legacy || !window.BBoardLogin) return;
  const copy = {
    vi: ['Đăng nhập', 'Đăng ký', 'Họ và tên', 'Email', 'Mật khẩu', 'Tài khoản B4UBoard',
      'Đăng nhập để mở lại hành trình đã lưu trên thiết bị khác.', 'Tạo tài khoản để lưu hành trình cùng bản dữ liệu MIS đã dùng.',
      'Dịch vụ tài khoản chưa được cấu hình. Bạn vẫn có thể vào chế độ khách.',
      'Kiểm tra hộp thư để xác nhận email, sau đó đăng nhập.', 'Không thể thực hiện yêu cầu. Kiểm tra thông tin và thử lại.',
      'Email hoặc mật khẩu chưa đúng, hoặc email chưa được xác nhận.', 'Đang xử lý…', 'Dịch vụ đăng nhập tạm thời không kết nối được.'],
    en: ['Sign in', 'Sign up', 'Full name', 'Email', 'Password', 'B4UBoard account',
      'Sign in to open your saved journey on another device.', 'Create an account to save your journey with its MIS release.',
      'Account service is not configured. Guest mode is available.',
      'Check your inbox to confirm your email, then sign in.', 'The request could not be completed. Check your details and retry.',
      'Email or password is incorrect, or the email is unconfirmed.', 'Working…', 'The sign-in service is temporarily unavailable.'],
    ja: ['ログイン', '新規登録', '氏名', 'メールアドレス', 'パスワード', 'B4UBoard アカウント',
      'ログインすると別の端末でも保存した行程を開けます。', 'アカウントを作成して、使用したMISデータと行程を保存できます。',
      'アカウントサービスは未設定です。ゲストモードをご利用ください。',
      '受信トレイでメールを確認してからログインしてください。', '処理できませんでした。入力内容を確認して再試行してください。',
      'メールアドレス、パスワード、またはメールの確認状況をご確認ください。', '処理中…', '現在ログインサービスに接続できません。'],
    'zh-CN': ['登录', '注册', '姓名', '邮箱', '密码', 'B4UBoard 帐户',
      '登录后可在其他设备打开已保存的行程。', '创建帐户以保存行程及其使用的 MIS 数据版本。',
      '帐户服务尚未配置，仍可使用访客模式。',
      '请在邮箱中确认地址，然后登录。', '请求未完成，请检查输入后重试。',
      '邮箱或密码不正确，或邮箱尚未确认。', '正在处理…', '暂时无法连接登录服务。'],
    ko: ['로그인', '가입', '이름', '이메일', '비밀번호', 'B4UBoard 계정',
      '로그인하면 다른 기기에서 저장한 여정을 열 수 있습니다.', '계정을 만들어 여정과 그때 사용한 MIS 자료를 저장하세요.',
      '계정 서비스가 아직 설정되지 않았습니다. 게스트 모드를 이용할 수 있습니다.',
      '받은 편지함에서 이메일을 확인한 뒤 로그인하세요.', '요청을 완료하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도하세요.',
      '이메일 또는 비밀번호가 틀렸거나 이메일이 확인되지 않았습니다.', '처리 중…', '로그인 서비스에 일시적으로 연결할 수 없습니다.'],
  };
  const text = () => copy[window.BBoardLocale?.getLanguage?.()] || copy.vi;
  const section = document.createElement('section');
  section.className = 'b4u-auth';
  section.setAttribute('data-bbx-translated', '');
  section.setAttribute('data-v231-localized', '');
  section.innerHTML = `
    <p class="b4u-auth-kicker" id="b4u-auth-title"></p>
    <div class="b4u-auth-tabs" role="tablist" aria-labelledby="b4u-auth-title">
      <button type="button" role="tab" id="b4u-sign-in" aria-controls="b4u-auth-panel" data-mode="signIn"></button>
      <button type="button" role="tab" id="b4u-sign-up" aria-controls="b4u-auth-panel" data-mode="signUp"></button>
    </div>
    <div role="tabpanel" id="b4u-auth-panel">
      <form class="b4u-auth-form" aria-describedby="b4u-auth-note b4u-auth-message">
        <label data-name-field hidden><span></span><input name="fullName" maxlength="80" autocomplete="name"></label>
        <label><span data-email-label></span><input name="email" type="email" maxlength="254" autocomplete="username" required></label>
        <label><span data-password-label></span><input name="password" type="password" maxlength="128" required></label>
        <button class="b4u-auth-action" type="submit" disabled></button>
      </form>
    </div>
    <p class="b4u-auth-note" id="b4u-auth-note"></p>
    <p class="b4u-auth-message" id="b4u-auth-message" role="status"></p>`;
  legacy.before(section);
  legacy.hidden = true;
  legacy.inert = true;

  const tabs = [...section.querySelectorAll('[role="tab"]')];
  const form = section.querySelector('form');
  const fullName = form.elements.fullName;
  const password = form.elements.password;
  const action = form.querySelector('button');
  const message = section.querySelector('[role="status"]');
  const config = window.B4U_AUTH_CONFIG;
  const authSessionKey = 'b4uboard-account-session';
  let client = null;
  let user = null;
  let mode = 'signIn';
  let pending = false;
  let restore = true;
  let notice = config ? null : 8;
  let isError = false;

  function render() {
    const labels = text();
    const signup = mode === 'signUp';
    section.querySelector('.b4u-auth-kicker').textContent = labels[5];
    tabs.forEach((tab, index) => {
      const active = tab.dataset.mode === mode;
      tab.textContent = labels[index];
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      if (active) section.querySelector('[role="tabpanel"]').setAttribute('aria-labelledby', tab.id);
    });
    fullName.closest('label').hidden = !signup;
    fullName.disabled = !signup;
    fullName.required = signup;
    fullName.previousElementSibling.textContent = labels[2];
    section.querySelector('[data-email-label]').textContent = labels[3];
    section.querySelector('[data-password-label]').textContent = labels[4];
    password.autocomplete = signup ? 'new-password' : 'current-password';
    password.minLength = signup ? 12 : 0;
    action.disabled = !client || pending;
    action.textContent = labels[pending ? 12 : signup ? 1 : 0];
    form.setAttribute('aria-busy', String(pending));
    section.querySelector('.b4u-auth-note').textContent = labels[signup ? 7 : 6];
    message.textContent = notice === null ? '' : labels[notice];
    message.dataset.kind = isError ? 'error' : 'info';
  }

  function choose(tab) {
    mode = tab.dataset.mode;
    password.value = '';
    if (client) notice = null;
    render();
  }

  function setUser(next) {
    if (user?.id === next?.id) return;
    user = next;
    document.dispatchEvent(new CustomEvent('b4u:account-change', {detail: user?.id || null}));
  }

  function enter(next) {
    if (!next?.email_confirmed_at) return false;
    setUser(next);
    try { sessionStorage.setItem(authSessionKey, '1'); } catch {}
    const campus = document.querySelector('[data-bbl-destination][aria-pressed="true"]')?.dataset.bblDestination;
    window.B4UProfile.startGuest(campus);
    const name = next.user_metadata?.full_name;
    if (typeof name === 'string' && name.trim()) window.B4UProfile.update({fullName: name.trim().slice(0, 80)});
    if (document.documentElement.classList.contains('bbl-locked')) window.BBoardLogin.loginAsDemo();
    return true;
  }

  function forgetAccount() {
    try { sessionStorage.removeItem(authSessionKey); } catch {}
    setUser(null);
  }

  tabs.forEach(tab => tab.addEventListener('click', () => choose(tab)));
  section.querySelector('[role="tablist"]').addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const tab = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1]
      : tabs.find(item => item.dataset.mode !== mode);
    choose(tab);
    tab.focus();
  });
  document.addEventListener('bboard:language', render);
  document.getElementById('bbl-guest')?.addEventListener('click', () => { restore = false; });
  document.addEventListener('b4u:logout', () => {
    restore = false;
    forgetAccount();
    if (client) void client.auth.signOut({scope: 'local'});
    requestAnimationFrame(() => form.elements.email.focus());
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!client || pending) return;
    pending = true;
    notice = null;
    render();
    const signup = mode === 'signUp';
    const credentials = {email: form.elements.email.value.trim(), password: password.value};
    try {
      if (signup) {
        const {error} = await client.auth.signUp({...credentials, options: {
          data: {full_name: fullName.value.trim()},
          emailRedirectTo: new URL('/', location.origin).href,
        }});
        notice = error ? 10 : 9;
        isError = Boolean(error);
        if (!error) {
          mode = 'signIn';
          fullName.value = '';
        }
      } else {
        const {data, error} = await client.auth.signInWithPassword(credentials);
        if (error || !enter(data.user)) {
          notice = 11;
          isError = true;
        }
      }
    } catch {
      notice = 13;
      isError = true;
    } finally {
      password.value = '';
      pending = false;
      render();
    }
  });

  window.B4UAccounts = Object.freeze({
    active: () => Boolean(user),
    async readJourney() {
      const {data, error} = await client.from('account_journeys').select('plan').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      return data?.plan ?? null;
    },
    async writeJourney(plan) {
      const table = client.from('account_journeys');
      const {error} = plan
        ? await table.upsert({user_id: user.id, plan})
        : await table.delete().eq('user_id', user.id);
      if (error) throw error;
    },
  });

  async function connect() {
    const sdk = document.createElement('script');
    sdk.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
    sdk.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
    sdk.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      sdk.onload = resolve;
      sdk.onerror = reject;
      document.head.append(sdk);
    });
    client = window.supabase.createClient(config.url, config.key, {auth: {flowType: 'pkce'}});
    const {data: {session}} = await client.auth.getSession();
    const next = session && restore ? (await client.auth.getUser()).data.user : null;
    if (!enter(next) && sessionStorage.getItem(authSessionKey)) window.BBoardLogin.logout();
    client.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT' && user) window.BBoardLogin.logout();
    });
    render();
  }

  render();
  if (config) connect().catch(() => {
    notice = 13;
    isError = true;
    render();
  });
})();
