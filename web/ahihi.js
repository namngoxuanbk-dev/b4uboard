(() => {
  'use strict';

  const locales = {
    vi: ['Trợ lý di chuyển ĐHQG-TP.HCM', 'Mở B4UBoard Ahihi', 'Đóng', 'Bắt đầu cuộc trò chuyện',
      'Đi học lúc 07:00 nên chọn chuyến nào?', 'Vì sao Cổng 2 cần đủ mẫu?', 'Khi lỡ xe, nên xem Plan B thế nào?',
      'Mã truy cập', 'Mở Ahihi', 'Hỏi Ahihi về hành trình…', 'Gửi', 'Ahihi đang soạn trả lời…',
      'Ahihi dùng AI. Hãy đối chiếu với bản dữ liệu đã duyệt trước khi đi.',
      'Mã truy cập chưa đúng.', 'Bạn đã gửi quá nhiều yêu cầu. Hãy thử lại sau.',
      'Ahihi chưa trả lời được. Câu hỏi vẫn còn để bạn gửi lại.', 'Phiên đã hết hạn. Nhập lại mã để tiếp tục.',
      'Ahihi chưa kết nối được. Hãy thử lại sau.', 'Bạn', 'Cuộc trò chuyện mới', 'Mở Decision Studio', 'Đã sẵn sàng'],
    en: ['VNU-HCM mobility assistant', 'Open B4UBoard Ahihi', 'Close', 'Start a conversation',
      'Which bus should I take for a 07:00 class?', 'Why does Gate 2 need more observations?', 'How should I use Plan B if I miss the bus?',
      'Access code', 'Unlock Ahihi', 'Ask Ahihi about your trip…', 'Send', 'Ahihi is preparing a reply…',
      'Ahihi uses AI. Check the approved data release before travelling.',
      'Incorrect access code.', 'Too many requests. Try again later.',
      'Ahihi could not reply. Your question is ready to resend.', 'The session expired. Enter the code again.',
      'Ahihi is unavailable. Try again later.', 'You', 'New conversation', 'Open Decision Studio', 'Ready'],
    ja: ['大学移動アシスタント', 'B4UBoard Ahihi を開く', '閉じる', '会話を始める',
      '7時の授業にはどのバスがよいですか？', 'ゲート2で追加観測が必要な理由は？', 'バスに乗れなかったら、代替案をどう使いますか？',
      'アクセスコード', 'Ahihi を開く', '通学について質問する…', '送信', 'Ahihi が回答を作成中…',
      'Ahihi はAIを使用します。出発前に承認済みのデータを確認してください。',
      'アクセスコードが違います。', 'リクエストが多すぎます。後でお試しください。',
      '回答できませんでした。質問は再送できます。', 'セッションが終了しました。コードを再入力してください。',
      '現在 Ahihi に接続できません。', 'あなた', '新しい会話', 'Decision Studio を開く', '接続済み'],
    'zh-CN': ['大学出行助手', '打开 B4UBoard Ahihi', '关闭', '开始对话',
      '07:00 上课，该坐哪班车？', '为什么 2 号门需要更多观察？', '如果没上车，该如何使用备选方案？',
      '访问码', '解锁 Ahihi', '向 Ahihi 咨询行程…', '发送', 'Ahihi 正在准备回答…',
      'Ahihi 使用 AI。出行前请核对已批准的数据版本。',
      '访问码不正确。', '请求过多，请稍后重试。',
      'Ahihi 暂时无法回答，问题已保留，可重新发送。', '会话已过期，请重新输入访问码。',
      '暂时无法连接 Ahihi。', '你', '新对话', '打开 Decision Studio', '已连接'],
    ko: ['대학 이동 도우미', 'B4UBoard Ahihi 열기', '닫기', '대화 시작',
      '07:00 수업에는 어떤 버스를 타야 하나요?', '2번 문에 관측이 더 필요한 이유는 무엇인가요?', '버스를 놓치면 대안을 어떻게 사용하나요?',
      '액세스 코드', 'Ahihi 열기', 'Ahihi에게 이동 방법을 물어보세요…', '보내기', 'Ahihi가 답변을 준비하고 있습니다…',
      'Ahihi는 AI를 사용합니다. 출발 전에 승인된 자료를 확인하세요.',
      '액세스 코드가 올바르지 않습니다.', '요청이 너무 많습니다. 나중에 다시 시도해 주세요.',
      '답변을 받지 못했습니다. 질문을 다시 보낼 수 있습니다.', '세션이 만료되었습니다. 코드를 다시 입력해 주세요.',
      '현재 Ahihi에 연결할 수 없습니다.', '나', '새 대화', 'Decision Studio 열기', '연결됨'],
  };
  const text = () => locales[window.BBoardLocale?.getLanguage?.()] || locales.vi;
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'ahihi-launcher';
  launcher.setAttribute('aria-haspopup', 'dialog');
  const logo = '<img class="ahihi-mark" src="./web/ahihi-logo.png" width="42" height="42" alt="">';
  launcher.innerHTML = logo + '<span>B4UBoard Ahihi</span>';

  const dialog = document.createElement('dialog');
  dialog.className = 'ahihi-dialog';
  dialog.setAttribute('aria-labelledby', 'ahihi-title');
  dialog.innerHTML = `
    <header class="ahihi-head">${logo}<div><h2 id="ahihi-title">B4UBoard Ahihi</h2><p></p></div>
      <button type="button" data-ahihi="close">×</button></header>
    <div class="ahihi-toolbar"><span data-ahihi="connection" hidden></span><button type="button" data-ahihi="reset"></button></div>
    <div class="ahihi-content">
      <div class="ahihi-starters"><h3></h3><div class="ahihi-prompts"></div></div>
      <div class="ahihi-transcript" role="log" aria-live="polite" aria-relevant="additions"></div>
      <p class="ahihi-status" role="status"></p>
    </div>
    <form class="ahihi-unlock" hidden><label><span></span><input type="password" maxlength="256" required autocomplete="off"></label><button type="submit"></button></form>
    <form class="ahihi-compose" hidden><textarea maxlength="1600" rows="2" required></textarea><button type="submit"></button></form>
    <footer class="ahihi-foot"><p></p><button type="button" data-ahihi="decision"></button></footer>`;
  for (const node of [launcher, dialog]) {
    node.setAttribute('data-bbx-translated', '');
    node.setAttribute('data-v231-localized', '');
    document.body.append(node);
  }
  const select = selector => dialog.querySelector(selector);
  const close = select('[data-ahihi="close"]');
  const reset = select('[data-ahihi="reset"]');
  const decision = select('[data-ahihi="decision"]');
  const unlock = select('.ahihi-unlock');
  const compose = select('.ahihi-compose');
  const code = unlock.querySelector('input');
  const question = compose.querySelector('textarea');
  const messages = select('.ahihi-transcript');
  const status = select('.ahihi-status');
  let conversation = '';
  let available = false;
  let unlocked = false;
  let publicChat = false;
  let waiting = false;
  let notice = null;
  let generation = 0;

  function render() {
    const t = text();
    launcher.setAttribute('aria-label', t[1]);
    close.setAttribute('aria-label', t[2]);
    reset.textContent = t[19];
    reset.disabled = waiting || !messages.children.length;
    decision.textContent = t[20];
    select('.ahihi-head p').textContent = t[0];
    select('.ahihi-starters h3').textContent = t[3];
    select('.ahihi-starters').hidden = Boolean(messages.children.length);
    select('[data-ahihi="connection"]').textContent = t[21];
    select('[data-ahihi="connection"]').hidden = !unlocked;
    select('.ahihi-foot p').textContent = t[12];
    select('.ahihi-unlock span').textContent = t[7];
    unlock.querySelector('button').textContent = t[8];
    compose.querySelector('button').textContent = t[10];
    question.placeholder = t[9];
    question.setAttribute('aria-label', t[9]);
    unlock.hidden = !available || unlocked || publicChat;
    compose.hidden = !available || !unlocked;
    for (const control of [code, question, compose.querySelector('button'), unlock.querySelector('button')]) {
      control.disabled = waiting;
    }
    status.textContent = notice === null ? '' : t[notice];
    status.dataset.error = String(notice !== null && notice !== 11);
    select('.ahihi-prompts').replaceChildren(...t.slice(4, 7).map(prompt => {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = prompt;
      control.disabled = !unlocked || waiting;
      control.addEventListener('click', () => {
        question.value = prompt;
        question.focus();
      });
      return control;
    }));
  }

  async function request(body) {
    const response = await fetch('/api/ahihi', body ? {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body),
    } : {});
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error);
    return payload;
  }

  function append(role, value) {
    const entry = document.createElement('article');
    entry.className = 'ahihi-bubble';
    entry.dataset.role = role;
    const label = document.createElement('strong');
    label.textContent = role === 'user' ? text()[18] : 'Ahihi';
    entry.append(label);
    if (role === 'user') {
      const content = document.createElement('p');
      content.textContent = value;
      entry.append(content);
    } else {
      let list = null;
      for (const line of value.split(/\r?\n/)) {
        const bullet = line.match(/^\s*[-*] +(.+)$/);
        if (bullet && !list) {
          list = document.createElement('ul');
          entry.append(list);
        } else if (!bullet) {
          list = null;
        }
        if (!line.trim()) continue;
        const content = document.createElement(bullet ? 'li' : 'p');
        const parts = (bullet ? bullet[1] : line.replace(/^#{1,6} +/, '')).split(/(\*\*[^*]+\*\*)/);
        for (const part of parts) {
          if (part.startsWith('**') && part.endsWith('**')) {
            const strong = document.createElement('b');
            strong.textContent = part.slice(2, -2);
            content.append(strong);
          } else {
            content.append(part);
          }
        }
        (list || entry).append(content);
      }
    }
    messages.append(entry);
    return entry;
  }

  function scrollChat() {
    const area = select('.ahihi-content');
    area.scrollTop = area.scrollHeight;
  }

  function clearChat() {
    generation += 1;
    conversation = '';
    messages.replaceChildren();
    question.value = '';
    code.value = '';
    notice = null;
    waiting = false;
    render();
  }

  async function openChat() {
    if (!dialog.open) dialog.showModal();
    if (waiting) return;
    const turn = generation;
    waiting = true;
    notice = 11;
    render();
    try {
      const info = await request();
      if (turn !== generation) return;
      publicChat = info.public;
      unlocked = info.unlocked;
      if (publicChat && !unlocked) unlocked = (await request({action: 'unlock'})).unlocked;
      if (turn !== generation) return;
      available = true;
      notice = null;
    } catch (error) {
      if (turn !== generation) return;
      available = false;
      unlocked = false;
      notice = error.message === 'limit' ? 14 : 17;
    } finally {
      if (turn === generation) {
        waiting = false;
        render();
        if (available && dialog.open) (unlocked ? question : code).focus();
      }
    }
  }
  launcher.addEventListener('click', openChat);
  document.addEventListener('b4u:ahihi-question', event => {
    if (typeof event.detail !== 'string') return;
    if (!question.value.trim()) question.value = event.detail.slice(0, question.maxLength);
    void openChat();
  });
  close.addEventListener('click', () => dialog.close());
  reset.addEventListener('click', () => { clearChat(); question.focus(); });
  decision.addEventListener('click', () => {
    dialog.close();
    window.B4UMISStudent?.open('decision');
  });
  dialog.addEventListener('close', () => launcher.focus());
  document.addEventListener('bboard:language', render);
  document.addEventListener('b4u:logout', () => {
    if (dialog.open) dialog.close();
    if (unlocked) void request({action: 'lock'}).catch(() => {});
    unlocked = false;
    clearChat();
  });

  unlock.addEventListener('submit', async event => {
    event.preventDefault();
    if (waiting) return;
    const pass = code.value;
    const turn = generation;
    waiting = true;
    notice = null;
    render();
    try {
      await request({action: 'unlock', code: pass});
      if (turn === generation) unlocked = true;
    } catch (error) {
      if (turn === generation) notice = error.message === 'code' ? 13 : error.message === 'limit' ? 14 : 17;
    } finally {
      if (turn === generation) {
        code.value = '';
        waiting = false;
        render();
        (unlocked ? question : code).focus();
      }
    }
  });

  compose.addEventListener('submit', async event => {
    event.preventDefault();
    const value = question.value.trim();
    if (!value || waiting || !unlocked) return;
    const turn = generation;
    const entry = append('user', value);
    question.value = '';
    waiting = true;
    notice = 11;
    render();
    scrollChat();
    try {
      const reply = await request({action: 'message', message: value, conversation});
      if (turn !== generation) return;
      conversation = reply.conversation;
      append('assistant', reply.answer);
      notice = null;
    } catch (error) {
      if (turn !== generation) return;
      entry.remove();
      question.value = value;
      if (error.message === 'locked' || error.message === 'conversation') {
        unlocked = error.message !== 'locked';
        conversation = '';
        notice = unlocked || publicChat ? 15 : 16;
        if (publicChat && !unlocked) {
          unlocked = await request({action: 'unlock'}).then(() => true, () => false);
          if (turn !== generation) return;
        }
      } else {
        notice = error.message === 'limit' ? 14 : 15;
      }
    } finally {
      if (turn === generation) {
        waiting = false;
        render();
        scrollChat();
        if (dialog.open) (unlocked ? question : code).focus();
      }
    }
  });
  question.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    compose.requestSubmit();
  });
  render();
})();
