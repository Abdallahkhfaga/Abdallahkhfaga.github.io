/* ===== خفاجة ستور: لوحة التحكم ===== */
{
const db = window.khDb;
const BUCKET = window.KH_CONFIG.bucket;
const PAGE = 30;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = (s) => String(s).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

let signupMode = false;
let CATS = [], PRODUCTS = [], shown = PAGE, editing = null, newPhoto = null, removePhoto = false;
let extras = []; /* {path} صورة موجودة أو {blob,url} صورة جديدة */
const MAX_EXTRA = 8;

/* ---------- helpers ---------- */
let toastTimer;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
function show(view) {
  ['loginView', 'pendingView', 'panelView'].forEach(v => { $('#' + v).hidden = v !== view; });
  $('#logoutBtn').hidden = view === 'loginView';
}
function arErr(e) {
  const m = (e && e.message) || '';
  if (/Invalid login/i.test(m)) return 'الإيميل أو الباسورد غلط.';
  if (/Email not confirmed/i.test(m)) return 'الحساب لسه مش متفعّل. قول لـ Claude في الشات.';
  if (/already registered/i.test(m)) return 'الإيميل ده عليه حساب قبل كده. ادخل بيه.';
  if (/Password should be/i.test(m)) return 'الباسورد ضعيف. خليه 8 حروف أو أرقام على الأقل.';
  if (/network|fetch/i.test(m)) return 'مفيش نت، أو الموقع مش واصل. جرّب تاني.';
  return 'حصلت مشكلة: ' + m;
}
function askConfirm(text) {
  return new Promise(res => {
    $('#confirmText').textContent = text; $('#confirmBox').hidden = false;
    const done = (v) => { $('#confirmBox').hidden = true; $('#confirmYes').onclick = $('#confirmNo').onclick = null; res(v); };
    $('#confirmYes').onclick = () => done(true); $('#confirmNo').onclick = () => done(false);
  });
}

/* ---------- auth ---------- */
async function checkSession() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return show('loginView');
  const { data, error } = await db.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (error || !data) return show('pendingView');
  show('panelView');
  loadStats();
  loadKeyStatus();
  loadRules();
  await loadAll();
  if (location.hash === '#key') openKeyCard();
  if (location.hash === '#rules') openKeyCard('rForm');
}
function openKeyCard(id = 'kForm') {
  const t = document.querySelector('.tab[data-tab="settings"]');
  if (t) t.click();
  setTimeout(() => { const f = document.getElementById(id); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'start' }); f.style.outline = '3px solid #e0b04f'; } }, 300);
}
function setMode(signup) {
  signupMode = signup;
  $('#loginTitle').textContent = signup ? 'اعمل حساب الأدمن' : 'تسجيل الدخول';
  $('#loginBtn').textContent = signup ? 'اعمل الحساب' : 'دخول';
  if ($('#toggleMode')) $('#toggleMode').textContent = signup ? 'عندي حساب، عايز أدخل' : 'أول مرة؟ اعمل حسابك';
  $('#password').autocomplete = signup ? 'new-password' : 'current-password';
  $('#pwHint').hidden = !signup;
  $('#loginMsg').textContent = '';
}
async function onLogin(e) {
  e.preventDefault();
  const email = $('#email').value.trim(), password = $('#password').value;
  $('#loginBtn').disabled = true; $('#loginMsg').textContent = 'استنى شوية...';
  try {
    if (signupMode) {
      const { error } = await db.auth.signUp({ email, password });
      if (error) throw error;
      $('#loginMsg').textContent = 'الحساب اتعمل. قول لـ Claude في الشات إنك عملته عشان يفعّله، وبعدها ادخل بنفس الإيميل والباسورد.';
      setTimeout(() => setMode(false), 100);
    } else {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
      $('#password').value = '';
      await checkSession();
    }
  } catch (err) { $('#loginMsg').textContent = arErr(err); }
  finally { $('#loginBtn').disabled = false; }
}

/* ---------- data ---------- */
async function loadAll() {
  const [c, p] = await Promise.all([
    db.from('categories').select('*').order('sort'),
    db.from('products').select('*').order('sort').order('id'),
  ]);
  if (c.error || p.error) return toast(arErr(c.error || p.error));
  CATS = c.data; PRODUCTS = p.data;
  fillCatSelects(); renderProducts(); renderCats(); loadSettings();
}
const cairoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const onOffer = (p) => p.offer_price != null && p.price != null && Number(p.offer_price) < Number(p.price) && (!p.offer_until || p.offer_until >= cairoToday());
/* أقرب جمعة جاية (أو النهارده لو النهارده جمعة)، عشان عروض المحل خميس وجمعة */
function nextFriday() {
  const t = cairoToday(), d = new Date(t + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7));
  return d.toISOString().slice(0, 10);
}
const catName = (id) => (CATS.find(c => c.id === id) || {}).name || 'من غير قسم';
function fillCatSelects() {
  const opts = CATS.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  $('#pCat').innerHTML = `<option value="all">كل الأقسام</option><option value="offers">🔥 اللي عليها عرض</option>${opts}<option value="none">من غير قسم</option>`;
  $('#pCategory').innerHTML = `<option value="">من غير قسم</option>${opts}`;
}

/* ---------- products ---------- */
function filteredProducts() {
  const q = norm($('#pSearch').value.trim()), cat = $('#pCat').value;
  return PRODUCTS.filter(p =>
    (cat === 'all' || (cat === 'offers' ? onOffer(p) : cat === 'none' ? !p.category_id : p.category_id === cat)) &&
    (!q || norm(p.name).includes(q)));
}
function renderProducts() {
  const list = filteredProducts();
  $('#pCount').textContent = `${list.length} منتج، منهم ${list.filter(p => p.image_path).length} بصورة`;
  $('#pList').innerHTML = list.slice(0, shown).map(p => `
    <button class="pitem${p.visible ? '' : ' off'}" data-id="${p.id}">
      ${p.image_path ? `<img src="${esc(window.khImg(p.image_path))}" alt="" loading="lazy">` : `<span class="noimg">📷</span>`}
      <span class="pinfo"><strong>${esc(p.name)}</strong>
        <small>${esc(catName(p.category_id))}${p.price != null ? ' · ' + Number(p.price).toLocaleString('ar-EG') + ' ج.م' : ''}${onOffer(p) ? ' · 🔥 عرض ' + Number(p.offer_price).toLocaleString('ar-EG') : ''}${p.visible ? '' : ' · مخفي'}</small></span>
    </button>`).join('') || '<p class="muted">مفيش منتجات بالبحث ده.</p>';
  $('#pMore').hidden = list.length <= shown;
}
function openEditor(p) {
  editing = p || null; newPhoto = null; removePhoto = false;
  $('#pFormTitle').textContent = p ? 'تعديل منتج' : 'منتج جديد';
  $('#pName').value = p ? p.name : '';
  $('#pCategory').value = p ? (p.category_id || '') : ($('#pCat').value !== 'all' && $('#pCat').value !== 'none' ? $('#pCat').value : '');
  $('#pPrice').value = p && p.price != null ? p.price : '';
  $('#pOffer').value = p && p.offer_price != null ? p.offer_price : '';
  $('#pOfferUntil').value = p && p.offer_until ? p.offer_until : '';
  $('#pDesc').value = p ? (p.description || '') : '';
  $('#pSpecs').value = p ? (p.specs || '') : '';
  extras = (p && p.images ? p.images : []).map(path => ({ path })); renderExtras(); $('#pExtraFile').value = '';
  $('#pVisible').checked = p ? p.visible : true;
  $('#pDelete').hidden = !p; $('#pMsg').textContent = ''; $('#pFile').value = '';
  setPhotoPreview(p && p.image_path ? window.khImg(p.image_path) : '');
  $('#editor').hidden = false;
}
function renderExtras() {
  $('#pExtraList').innerHTML = extras.map((x, i) =>
    `<div class="xitem"><img src="${esc(x.url || window.khImg(x.path))}" alt=""><button type="button" data-xdel="${i}" aria-label="شيل الصورة">✕</button></div>`).join('');
}
async function onPickExtras(e) {
  const files = [...e.target.files]; e.target.value = '';
  for (const f of files) {
    if (extras.length >= MAX_EXTRA) { toast(`أقصى عدد ${MAX_EXTRA} صور زيادة`); break; }
    try { const blob = await shrink(f); extras.push({ blob, url: URL.createObjectURL(blob) }); } catch (err) { toast(err.message); }
  }
  renderExtras();
}
function setPhotoPreview(src) {
  $('#pPhoto').hidden = !src; $('#pNoPhoto').hidden = !!src; $('#pRemovePhoto').hidden = !src;
  if (src) $('#pPhoto').src = src; else $('#pPhoto').removeAttribute('src');
}
/* بنصغّر الصورة على الموبايل قبل الرفع عشان الموقع يفضل سريع */
function shrink(file, max = 1000, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? resolve(b) : reject(new Error('image')), 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('الصورة دي مش بتفتح')); };
    img.src = url;
  });
}
async function onPickPhoto(e) {
  const f = e.target.files[0]; if (!f) return;
  try { newPhoto = await shrink(f); removePhoto = false; setPhotoPreview(URL.createObjectURL(newPhoto)); }
  catch (err) { toast(err.message); }
}
async function onSaveProduct(e) {
  e.preventDefault();
  const name = $('#pName').value.trim(); if (!name) return;
  const priceRaw = $('#pPrice').value.trim();
  const offerRaw = $('#pOffer').value.trim();
  if (offerRaw !== '' && (priceRaw === '' || Number(offerRaw) >= Number(priceRaw))) {
    $('#pMsg').textContent = 'سعر العرض لازم يبقى أقل من السعر العادي.'; return;
  }
  const row = {
    name, category_id: $('#pCategory').value || null,
    price: priceRaw === '' ? null : Number(priceRaw),
    description: $('#pDesc').value.trim() || null,
    specs: $('#pSpecs').value.trim() || null,
    visible: $('#pVisible').checked,
    offer_price: offerRaw === '' ? null : Number(offerRaw),
    offer_until: offerRaw === '' ? null : ($('#pOfferUntil').value || null),
  };
  $('#pSave').disabled = true; $('#pMsg').textContent = 'بيتحفظ...';
  try {
    let saved;
    if (editing) {
      const r = await db.from('products').update(row).eq('id', editing.id).select().single();
      if (r.error) throw r.error; saved = r.data;
    } else {
      const maxSort = PRODUCTS.reduce((m, p) => Math.max(m, p.sort || 0), 0);
      const r = await db.from('products').insert({ ...row, sort: maxSort + 1 }).select().single();
      if (r.error) throw r.error; saved = r.data;
    }
    const oldPath = saved.image_path;
    if (newPhoto) {
      const path = `p${saved.id}-${Date.now()}.jpg`;
      const up = await db.storage.from(BUCKET).upload(path, newPhoto, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (up.error) throw up.error;
      const r = await db.from('products').update({ image_path: path }).eq('id', saved.id).select().single();
      if (r.error) throw r.error; saved = r.data;
      if (oldPath) await db.storage.from(BUCKET).remove([oldPath]);
    } else if (removePhoto && oldPath) {
      const r = await db.from('products').update({ image_path: null }).eq('id', saved.id).select().single();
      if (r.error) throw r.error; saved = r.data;
      await db.storage.from(BUCKET).remove([oldPath]);
    }
    const before = saved.images || [];
    const paths = [];
    for (const [k, x] of extras.entries()) {
      if (x.path) { paths.push(x.path); continue; }
      const path = `p${saved.id}-x${Date.now()}-${k}.jpg`;
      const up = await db.storage.from(BUCKET).upload(path, x.blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (up.error) throw up.error;
      paths.push(path); extras[k] = { path };
    }
    if (paths.join('|') !== before.join('|')) {
      const r = await db.from('products').update({ images: paths }).eq('id', saved.id).select().single();
      if (r.error) throw r.error; saved = r.data;
      const gone = before.filter(x => !paths.includes(x) && !x.startsWith('images/'));
      if (gone.length) await db.storage.from(BUCKET).remove(gone);
    }
    const i = PRODUCTS.findIndex(p => p.id === saved.id);
    if (i >= 0) PRODUCTS[i] = saved; else PRODUCTS.push(saved);
    $('#editor').hidden = true; renderProducts(); toast('اتحفظ ✔');
  } catch (err) { $('#pMsg').textContent = arErr(err); }
  finally { $('#pSave').disabled = false; }
}
async function onDeleteProduct() {
  if (!editing) return;
  if (!(await askConfirm(`تمسح "${editing.name}" من الموقع خالص؟ مش هينفع ترجّعه.`))) return;
  const r = await db.from('products').delete().eq('id', editing.id);
  if (r.error) return toast(arErr(r.error));
  const files = [editing.image_path, ...(editing.images || [])].filter(x => x && !x.startsWith('images/'));
  if (files.length) await db.storage.from(BUCKET).remove(files);
  PRODUCTS = PRODUCTS.filter(p => p.id !== editing.id);
  $('#editor').hidden = true; renderProducts(); toast('اتمسح');
}

/* ---------- categories ---------- */
function renderCats() {
  $('#cList').innerHTML = CATS.map(c => `
    <div class="crow" data-id="${esc(c.id)}">
      <input class="cname" value="${esc(c.name)}" aria-label="اسم القسم">
      <input class="csort" type="number" value="${c.sort}" aria-label="الترتيب" dir="ltr">
      <button class="btn primary csave" type="button">حفظ</button>
      <button class="btn danger-ghost cdel" type="button">مسح</button>
    </div>`).join('');
}
async function onCatClick(e) {
  const row = e.target.closest('.crow'); if (!row) return;
  const id = row.dataset.id;
  if (e.target.closest('.csave')) {
    const name = $('.cname', row).value.trim(), sort = Number($('.csort', row).value) || 0;
    if (!name) return;
    const r = await db.from('categories').update({ name, sort }).eq('id', id);
    if (r.error) return toast(arErr(r.error));
    Object.assign(CATS.find(c => c.id === id), { name, sort });
    CATS.sort((a, b) => a.sort - b.sort); fillCatSelects(); renderCats(); renderProducts(); toast('اتحفظ ✔');
  }
  if (e.target.closest('.cdel')) {
    const c = CATS.find(x => x.id === id);
    if (!(await askConfirm(`تمسح قسم "${c.name}"؟ منتجاته هتفضل موجودة من غير قسم.`))) return;
    const r = await db.from('categories').delete().eq('id', id);
    if (r.error) return toast(arErr(r.error));
    CATS = CATS.filter(x => x.id !== id);
    PRODUCTS.forEach(p => { if (p.category_id === id) p.category_id = null; });
    fillCatSelects(); renderCats(); renderProducts(); toast('اتمسح');
  }
}
async function onCatAdd(e) {
  e.preventDefault();
  const name = $('#cNewName').value.trim(); if (!name) return;
  const id = 'c' + Date.now().toString(36);
  const sort = CATS.reduce((m, c) => Math.max(m, c.sort), 0) + 1;
  const r = await db.from('categories').insert({ id, name, sort });
  if (r.error) return toast(arErr(r.error));
  CATS.push({ id, name, sort }); $('#cNewName').value = '';
  fillCatSelects(); renderCats(); toast('القسم اتضاف ✔');
}

/* ---------- settings ---------- */
const FIELDS = [
  ['shop_name', 'اسم المحل'], ['tagline', 'العنوان الكبير في أول الموقع'], ['hero_sub', 'الجملة اللي تحته', 'area'],
  ['about', 'مين إحنا', 'area'], ['phone1', 'رقم تليفون 1'], ['phone2', 'رقم تليفون 2'], ['phone3', 'رقم تليفون 3'],
  ['whatsapp', 'رقم الواتساب بالكود الدولي (مثلاً 201007100312)'], ['address', 'العنوان'],
  ['hours', 'المواعيد', 'area'], ['delivery', 'التوصيل', 'area'],
  ['instagram', 'لينك إنستجرام'], ['facebook', 'لينك فيسبوك'], ['maps', 'لينك خرائط جوجل'],
  ['rating', 'تقييم جوجل (مثلاً 4.5)'], ['rating_count', 'عدد التقييمات'],
  ['show_prices', 'إظهار الأسعار في الموقع', 'yesno'],
];
async function loadSettings() {
  const r = await db.from('settings').select('key,value');
  if (r.error) return toast(arErr(r.error));
  const S = Object.fromEntries(r.data.map(x => [x.key, x.value]));
  $('#sFields').innerHTML = FIELDS.map(([k, label, type]) => {
    const v = esc(S[k] ?? '');
    if (type === 'area') return `<label>${label}<textarea name="${k}" rows="3">${v}</textarea></label>`;
    if (type === 'yesno') return `<label>${label}<select name="${k}"><option value="no"${S[k] !== 'yes' ? ' selected' : ''}>لا، خلي الزبون يسأل واتساب</option><option value="yes"${S[k] === 'yes' ? ' selected' : ''}>أيوه، اظهر السعر</option></select></label>`;
    return `<label>${label}<input name="${k}" value="${v}"${/phone|whatsapp|instagram|facebook|maps|rating/.test(k) ? ' dir="ltr"' : ''}></label>`;
  }).join('');
}
async function onSaveSettings(e) {
  e.preventDefault();
  const rows = FIELDS.map(([k]) => ({ key: k, value: (e.target.elements[k].value || '').trim() }));
  const bad = rows.find(r => /instagram|facebook|maps/.test(r.key) && r.value && !/^https:\/\//.test(r.value));
  if (bad) return toast('اللينكات لازم تبدأ بـ https://');
  const r = await db.from('settings').upsert(rows);
  toast(r.error ? arErr(r.error) : 'بيانات المحل اتحفظت ✔');
}

/* ---------- stats ---------- */
let STATS = null, statPeriod = 'today';
const num = (n) => Number(n || 0).toLocaleString('ar-EG');
const escS = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function loadStats() {
  const { data, error } = await db.rpc('shop_stats');
  if (error) return toast(arErr(error));
  STATS = data; renderStats();
}
function renderStats() {
  if (!STATS) return;
  const p = (STATS.periods || {})[statPeriod] || {};
  $('#kVisitors').textContent = num(p.visitors);
  $('#kVisits').textContent = num(p.visits);
  $('#kWa').textContent = num(p.whatsapp);
  $('#kSearch').textContent = num(p.searches);
  $('#kChat').textContent = num(p.chats);
  const days = STATS.daily || [];
  const max = Math.max(1, ...days.map(d => d.visitors));
  $('#stDaily').innerHTML = days.map(d => {
    const dt = new Date(d.day + 'T12:00:00');
    const lbl = dt.toLocaleDateString('ar-EG', { day: 'numeric', month: 'numeric' });
    return `<div class="bar"><span class="bv">${num(d.visitors)}</span><i style="height:${Math.round(d.visitors / max * 100)}%"></i><small>${escS(lbl)}</small></div>`;
  }).join('');
  const li = (arr, key) => arr.length ? arr.map(x => `<li><span>${escS(x[key])}</span><b>${num(x.n)}</b></li>`).join('') : '<li class="none">لسه مفيش</li>';
  $('#stProducts').innerHTML = li(STATS.top_products || [], 'name');
  $('#stSearches').innerHTML = li(STATS.top_searches || [], 'q');
}

/* ---------- AI chat key ---------- */
async function loadKeyStatus() {
  const { data, error } = await db.rpc('chat_key_status');
  if (error) { $('#kStatus').textContent = 'مقدرناش نعرف حالة الشات.'; return; }
  $('#kStatus').textContent = data && data.set
    ? '✅ الشات شغال. لو عايز تغيّر المفتاح الصق الجديد واحفظ.'
    : '⚠️ الشات لسه مش شغال. الصق المفتاح من جوجل واحفظ.';
}
async function onSaveKey(e) {
  e.preventDefault();
  const k = $('#kInput').value.trim();
  if (!k) return toast('الصق المفتاح الأول');
  const { error } = await db.rpc('set_chat_key', { k });
  $('#kInput').value = '';
  if (error) return toast(/bad key/.test(error.message || '') ? 'المفتاح ده شكله مش صح. انسخه تاني من جوجل.' : arErr(error));
  toast('المفتاح اتحفظ ✔');
  loadKeyStatus();
}

/* ---------- AI chat owner rules ---------- */
async function loadRules() {
  const { data, error } = await db.rpc('get_chat_rules');
  if (error) { $('#rStatus').textContent = 'مقدرناش نجيب التعليمات.'; return; }
  $('#rInput').value = (data && data.text) || '';
  rCount();
  $('#rStatus').textContent = data && data.updated_at
    ? 'آخر تعديل: ' + new Date(data.updated_at).toLocaleString('ar-EG')
    : 'لسه مفيش تعليمات.';
}
function rCount() { $('#rCount').textContent = ($('#rInput').value || '').length.toLocaleString('ar-EG'); }
async function onSaveRules(e) {
  e.preventDefault();
  const t = $('#rInput').value;
  const { error } = await db.rpc('set_chat_rules', { t });
  if (error) return toast(/too long/.test(error.message || '') ? 'التعليمات طويلة أوي، قصّرها شوية.' : arErr(error));
  toast('التعليمات اتحفظت ✔');
  loadRules();
}

/* ---------- start ---------- */
document.addEventListener('DOMContentLoaded', () => {
  setMode(false);
  $('#loginForm').addEventListener('submit', onLogin);
  $('#toggleMode')?.addEventListener('click', () => setMode(!signupMode));
  $('#logoutBtn').addEventListener('click', async () => { await db.auth.signOut(); show('loginView'); });
  $$('.tab').forEach(t => t.addEventListener('click', () => {
    $$('.tab').forEach(x => x.classList.toggle('active', x === t));
    $$('.tabpane').forEach(p => { p.hidden = p.id !== 'tab-' + t.dataset.tab; });
    if (t.dataset.tab === 'stats') loadStats();
  }));
  $('#pSearch').addEventListener('input', () => { shown = PAGE; renderProducts(); });
  $('#pCat').addEventListener('change', () => { shown = PAGE; renderProducts(); });
  $('#pMore').addEventListener('click', () => { shown += PAGE; renderProducts(); });
  $('#pList').addEventListener('click', (e) => {
    const b = e.target.closest('.pitem'); if (!b) return;
    openEditor(PRODUCTS.find(p => p.id === Number(b.dataset.id)));
  });
  $('#addProduct').addEventListener('click', () => openEditor(null));
  $('#closeEditor').addEventListener('click', () => { $('#editor').hidden = true; });
  $('#pFile').addEventListener('change', onPickPhoto);
  $('#pExtraFile').addEventListener('change', onPickExtras);
  $('#pExtraList').addEventListener('click', (e) => { const b = e.target.closest('[data-xdel]'); if (!b) return; extras.splice(Number(b.dataset.xdel), 1); renderExtras(); });
  $('#pOffer').addEventListener('input', () => { if ($('#pOffer').value.trim() && !$('#pOfferUntil').value) $('#pOfferUntil').value = nextFriday(); });
  $('#pRemovePhoto').addEventListener('click', () => { newPhoto = null; removePhoto = true; setPhotoPreview(''); });
  $('#pForm').addEventListener('submit', onSaveProduct);
  $('#pDelete').addEventListener('click', onDeleteProduct);
  $('#cList').addEventListener('click', onCatClick);
  $('#cAdd').addEventListener('submit', onCatAdd);
  $('#sForm').addEventListener('submit', onSaveSettings);
  $('#kForm').addEventListener('submit', onSaveKey);
  $('#rForm').addEventListener('submit', onSaveRules);
  $('#rInput').addEventListener('input', rCount);
  $('#stRefresh').addEventListener('click', loadStats);
  $('#stPeriods').addEventListener('click', (e) => {
    const b = e.target.closest('.per'); if (!b) return;
    statPeriod = b.dataset.p;
    $$('.per').forEach(x => x.classList.toggle('active', x === b));
    renderStats();
  });
  db.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') show('loginView'); });
  checkSession();
});
}
