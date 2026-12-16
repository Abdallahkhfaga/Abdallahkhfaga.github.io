/* Khfaga Store – AI chat widget (talks to the shop-chat edge function) */
(() => {
  const URL_FN = `${window.KH_CONFIG.url}/functions/v1/shop-chat`;
  const KEY = window.KH_CONFIG.key;
  const history = [];
  let busy = false;

  const vid = () => {
    try {
      let v = localStorage.getItem('kh_vid');
      if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)).slice(0, 36); localStorage.setItem('kh_vid', v); }
      return v;
    } catch (e) { return 'anon-' + Math.random().toString(36).slice(2, 12); }
  };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const btn = el('button', 'chat-float'); btn.type = 'button'; btn.setAttribute('aria-label', 'اسأل المساعد'); btn.textContent = '🤖';
  const box = el('section', 'chat-box'); box.hidden = true; box.setAttribute('aria-label', 'شات المحل');
  const head = el('div', 'chat-head');
  const title = el('div', 'chat-title');
  title.append(el('strong', '', 'مساعد خفاجة ستور'), el('small', '', 'اسألني عن أي منتج أو عن المحل'));
  const close = el('button', 'chat-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', 'اقفل');
  head.append(title, close);
  const list = el('div', 'chat-list');
  const form = el('form', 'chat-form');
  const input = el('input'); input.type = 'text'; input.maxLength = 500; input.placeholder = 'اكتب سؤالك هنا…'; input.setAttribute('aria-label', 'سؤالك');
  const send = el('button', 'chat-send', 'ابعت'); send.type = 'submit';
  form.append(input, send);
  const note = el('p', 'chat-note', 'ده رد آلي. للطلب أو السعر الأكيد كلمنا واتساب.');
  box.append(head, list, form, note);
  document.body.append(btn, box);

  const add = (who, text) => {
    const m = el('div', 'msg ' + who, text);
    list.append(m); list.scrollTop = list.scrollHeight;
    return m;
  };

  let greeted = false;
  btn.addEventListener('click', () => {
    box.hidden = !box.hidden;
    if (!box.hidden) {
      if (!greeted) { add('bot', 'أهلاً بيك في خفاجة ستور 👋 عايز تسأل على إيه؟'); greeted = true; }
      setTimeout(() => input.focus(), 50);
    }
  });
  close.addEventListener('click', () => { box.hidden = true; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q || busy) return;
    busy = true; send.disabled = true; input.value = '';
    add('me', q);
    history.push({ role: 'user', text: q });
    const wait = add('bot typing', '…');
    try {
      const r = await fetch(URL_FN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ visitor: vid(), messages: history.slice(-12) }),
      });
      const j = await r.json().catch(() => ({}));
      const text = j.text || 'معلش حصلت مشكلة. كلمنا على واتساب وهنرد عليك.';
      wait.className = 'msg bot'; wait.textContent = text;
      if (j.text && !j.error && !j.limited && !j.unavailable) history.push({ role: 'model', text });
      else history.pop();
    } catch (err) {
      wait.className = 'msg bot'; wait.textContent = 'مفيش نت أو الشات مش واصل. جرّب تاني أو كلمنا واتساب.';
      history.pop();
    }
    list.scrollTop = list.scrollHeight;
    busy = false; send.disabled = false; input.focus();
  });
})();
