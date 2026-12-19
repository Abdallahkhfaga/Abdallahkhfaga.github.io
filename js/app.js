/* ===== خفاجة ستور: الصفحة الرئيسية (بتقرا كل حاجة من قاعدة البيانات) ===== */
{
const db = window.khDb;
const PAGE = 24;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = (u) => /^https:\/\//.test(u || '') ? u : '';
const norm = (s) => String(s).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

let S = {}, CATS = [], PRODUCTS = [];
let currentCat = 'all', query = '', shown = PAGE;

const waNumber = () => (S.whatsapp || '201007100312').replace(/\D/g, '');
const waLink = (text) => `https://wa.me/${waNumber()}?text=${encodeURIComponent(text)}`;
const shopName = () => S.shop_name || 'خفاجة ستور';
const money = (n) => `${Number(n).toLocaleString('en-US')} ج.م`;
const showPrices = () => S.show_prices === 'yes';
/* ---------- offers: a real lower price for a set time, set from the control panel ---------- */
const cairoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const onOffer = (p) => p.offer_price != null && p.price != null && Number(p.offer_price) < Number(p.price) && (!p.offer_until || p.offer_until >= cairoToday());
const unitPrice = (p) => onOffer(p) ? Number(p.offer_price) : Number(p.price);
const WEB_OFF = 0.30;
const webPrice = (n) => Math.round(Number(n) * (1 - WEB_OFF));
const webLine = (p) => `<small class="p-web">بخصم الموقع 30%: <b>${money(webPrice(unitPrice(p)))}</b></small>`;
const shortDate = (d) => { const [y, m, dd] = d.split('-'); return `${+dd}/${+m}`; };
const countLabel = (n) => n === 1 ? 'منتج واحد' : n === 2 ? 'منتجين' : (n >= 3 && n <= 10) ? `${n} منتجات` : `${n} منتج`;

/* ---------- shopping cart (kept in this browser only) ---------- */
let CART = {};
try { CART = JSON.parse(localStorage.getItem('kh_cart') || '{}') || {}; } catch (e) { CART = {}; }
const saveCart = () => { try { localStorage.setItem('kh_cart', JSON.stringify(CART)); } catch (e) {} };
const cartCount = () => Object.values(CART).reduce((a, b) => a + b, 0);
const productById = (id) => PRODUCTS.find(p => String(p.id) === String(id));
function cartLines() {
  return Object.entries(CART).map(([id, qty]) => ({ id, qty, p: productById(id) })).filter(l => l.p && l.qty > 0);
}
function setQty(id, qty) {
  qty = Math.max(0, Math.min(99, qty | 0));
  if (qty) CART[id] = qty; else delete CART[id];
  saveCart(); updateCartUI();
}
function addToCart(id) {
  const p = productById(id); if (!p) return;
  setQty(id, (CART[id] || 0) + 1);
  toast(`اتضاف للسلة: ${p.name.length > 30 ? p.name.slice(0, 30) + '…' : p.name}`);
  const b = $('#cartBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}
function updateCartUI() {
  const n = cartCount();
  const badge = $('#cartBadge');
  badge.hidden = !n; badge.textContent = n > 99 ? '99+' : n;
  $$('[data-add]').forEach(b => {
    const q = CART[b.dataset.add];
    b.classList.toggle('in-cart', !!q);
    b.textContent = q ? `✓ في السلة (${q})` : '🛒 أضف للسلة';
  });
  renderCart();
}
function renderCart() {
  const lines = cartLines();
  const box = $('#cartItems'), sum = $('#cartSum'), form = $('#cartForm');
  if (!lines.length) {
    box.innerHTML = '<div class="cart-empty"><span>🛒</span><p>السلة فاضية</p><a href="#products" class="btn btn-ghost" data-close-cart>تسوّق الآن</a></div>';
    sum.innerHTML = ''; form.hidden = true; return;
  }
  form.hidden = false;
  let total = 0, unpriced = 0;
  box.innerHTML = lines.map(({ id, qty, p }) => {
    const priced = showPrices() && p.price != null;
    if (priced) total += unitPrice(p) * qty; else unpriced++;
    return `<div class="cart-item">
      <img src="${esc(p.image_path ? window.khImg(p.image_path) : 'images/logo.jpg')}" alt="" loading="lazy">
      <div class="ci-info">
        <strong>${esc(p.name)}</strong>
        <span>${priced ? money(unitPrice(p) * qty) : 'السعر هيتأكد على واتساب'}</span>
      </div>
      <div class="ci-qty">
        <button type="button" data-inc="${esc(id)}" aria-label="زوّد">+</button>
        <b>${qty}</b>
        <button type="button" data-dec="${esc(id)}" aria-label="قلّل">−</button>
      </div>
      <button type="button" class="ci-del" data-del="${esc(id)}" aria-label="شيل من السلة">🗑️</button>
    </div>`;
  }).join('');
  sum.innerHTML = `<div class="cs-row"><span>عدد القطع</span><b>${cartCount()}</b></div>
    ${total ? `<div class="cs-row"><span>المجموع</span><b>${money(total)}</b></div>
    <div class="cs-row cs-off"><span>خصم الموقع 30%</span><b>− ${money(total - webPrice(total))}</b></div>` : ''}
    <div class="cs-row cs-total"><span>الإجمالي بعد الخصم</span><b>${total ? money(webPrice(total)) : '—'}</b></div>
    ${unpriced ? `<p class="cs-hint">${unpriced === 1 ? 'منتج واحد من غير سعر، وهنقولك سعره' : unpriced + ' منتجات من غير سعر، وهنقولك أسعارهم'} على واتساب.</p>` : ''}
    <p class="cs-hint">الإجمالي من غير التوصيل.</p>`;
}
function openCart() {
  renderCart();
  $('#cartOverlay').hidden = false;
  $('#cartDrawer').classList.add('open'); $('#cartDrawer').setAttribute('aria-hidden', 'false');
  document.body.classList.add('cart-open');
}
function closeCart() {
  $('#cartOverlay').hidden = true;
  $('#cartDrawer').classList.remove('open'); $('#cartDrawer').setAttribute('aria-hidden', 'true');
  document.body.classList.remove('cart-open');
}
function sendOrder(e) {
  e.preventDefault();
  const lines = cartLines(); if (!lines.length) return;
  const name = $('#oName').value.trim(), phone = $('#oPhone').value.trim(), addr = $('#oAddr').value.trim(), note = $('#oNote').value.trim();
  if (!name) return toast('اكتب اسمك الأول');
  if (phone.replace(/\D/g, '').length < 10) return toast('اكتب رقم موبايل صحيح');
  if (!addr) return toast('اكتب العنوان');
  let total = 0;
  const items = lines.map(({ qty, p }, i) => {
    const priced = showPrices() && p.price != null;
    if (priced) total += unitPrice(p) * qty;
    return `${i + 1}. ${p.name} × ${qty}${priced ? ` = ${money(unitPrice(p) * qty)}${onOffer(p) ? ' (عرض)' : ''}` : ' (اسأل على السعر)'}`;
  });
  const msg = [`طلب جديد من موقع ${shopName()}`, '', ...items, '',
    ...(total ? [`المجموع: ${money(total)}`, `خصم الموقع 30%: − ${money(total - webPrice(total))}`, `الإجمالي بعد الخصم: ${money(webPrice(total))} (من غير التوصيل)`]
      : ['الإجمالي: هيتحدد (من غير التوصيل)']),
    'طلب من الموقع: عليه خصم 30% على كل حاجة', '',
    `الاسم: ${name}`, `الموبايل: ${phone}`, `العنوان: ${addr}`, ...(note ? [`ملاحظات: ${note}`] : [])].join('\n');
  track('whatsapp', { detail: 'طلب من السلة' });
  const url = waLink(msg);
  const w = window.open(url, '_blank');
  if (w) w.opener = null; else location.href = url;
  toast('افتح واتساب ودوس إرسال عشان الطلب يوصلنا');
}

function applySettings() {
  const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.textContent = v; };
  set('heroTitle', S.tagline);
  set('heroSub', S.hero_sub);
  set('aboutText', S.about);
  set('addressText', S.address);
  set('hoursText', S.hours);
  set('footHours', S.hours);
  set('deliveryText', S.delivery);
  if (S.rating) set('heroBadge', `⭐ ${S.rating} على جوجل من ${S.rating_count || ''} تقييم`);
  const phones = [S.phone1, S.phone2, S.phone3].filter(Boolean);
  if (phones.length) $('#phones').innerHTML = phones.map(p =>
    `<a href="tel:+2${esc(p.replace(/\D/g, ''))}" dir="ltr">${esc(p)}</a>`).join('<br>');
  [['lnkIg', S.instagram], ['lnkFb', S.facebook]].forEach(([id, u]) => {
    const el = document.getElementById(id); if (!el) return;
    if (safeUrl(u)) el.href = u; else if (u === '') el.hidden = true;
  });
  $$('a[href^="https://wa.me/"]').forEach(a => { if (!a.href.includes('?')) a.href = `https://wa.me/${waNumber()}`; });
}

const CAT_ICONS = { acc_protect: '🛡️', chargers: '🔌', cables: '🔗', audio: '🎧', watch: '⌚', car: '🚗', storage: '💾', stands: '📸', pc: '💻', dish: '📡', other: '🔋' };
const catIcon = (id) => CAT_ICONS[id] || '📦';

function renderFilters() {
  const all = [['all', 'الكل'], ...(PRODUCTS.some(onOffer) ? [['offers', '🔥 العروض']] : []), ...CATS.map(c => [c.id, c.name])];
  $('#filters').innerHTML = all.map(([k, label]) =>
    `<button class="filter-btn${k === currentCat ? ' active' : ''}" data-cat="${esc(k)}">${esc(label)}</button>`).join('');
  const bar = $('#catBar');
  if (bar) bar.innerHTML = all.map(([k, label]) =>
    `<button data-cat="${esc(k)}"${k === currentCat ? ' class="active"' : ''}>${esc(label)}</button>`).join('');
}

function renderCatTiles() {
  const counts = {};
  PRODUCTS.forEach(p => { counts[p.category_id] = (counts[p.category_id] || 0) + 1; });
  const grid = $('#catGrid');
  if (grid) grid.innerHTML = CATS.filter(c => counts[c.id]).map(c => `
    <button class="cat-tile" data-cat="${esc(c.id)}">
      <span class="c-ico">${catIcon(c.id)}</span>
      <strong>${esc(c.name)}</strong>
      <small>${countLabel(counts[c.id])}</small>
    </button>`).join('');
  const foot = $('#footCats');
  if (foot) foot.innerHTML = CATS.filter(c => counts[c.id]).map(c =>
    `<li><button data-cat="${esc(c.id)}">${esc(c.name)}</button></li>`).join('');
}

function pickCat(cat, scroll) {
  if (document.body.classList.contains('pv-open')) { history.pushState(null, '', '#products'); closeProduct(); lastHash = '#products'; }
  currentCat = cat; shown = PAGE; renderFilters(); renderProducts();
  if (scroll) document.getElementById('products').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function filtered() {
  const words = norm(query.trim()).split(/\s+/).filter(Boolean);
  return PRODUCTS.filter(p => {
    if (currentCat === 'offers') { if (!onOffer(p)) return false; }
    else if (currentCat !== 'all' && p.category_id !== currentCat) return false;
    const name = norm(p.name);
    return words.every(w => name.includes(w));
  });
}

function cardHtml(p) {
    const hasPrice = showPrices() && p.price != null;
    const offer = hasPrice && onOffer(p);
  return `
    <article class="product">
      <a class="p-img${p.image_path ? ' p-photo' : ' p-wait'}" href="#p-${p.id}" aria-label="${esc(p.name)}">${offer ? '<span class="p-badge">عرض</span>' : ''}${p.image_path
        ? `<img src="${esc(window.khImg(p.image_path))}" alt="${esc(p.name)}" loading="lazy">`
        : `<img src="images/logo.jpg" alt="" loading="lazy"><span class="p-img-note">الصورة قريب</span>`}</a>
      <div class="p-body">
        <h3 class="p-name"><a href="#p-${p.id}">${esc(p.name)}</a></h3>
        ${p.description ? `<p class="p-desc">${esc(p.description)}</p>` : ''}
        <div class="p-foot">
          ${offer ? `<span class="p-price">${money(p.offer_price)}</span><s class="p-old">بدل ${money(p.price)}</s>`
            : hasPrice ? `<span class="p-price">${money(p.price)}</span>` : '<span class="p-ask">اسأل على السعر</span>'}
        </div>
        ${hasPrice ? webLine(p) : ''}
        ${offer && p.offer_until ? `<small class="p-until">العرض لحد ${shortDate(p.offer_until)}</small>` : ''}
        <div class="p-actions">
          <button type="button" class="add-btn${CART[p.id] ? ' in-cart' : ''}" data-add="${p.id}">${CART[p.id] ? `✓ في السلة (${CART[p.id]})` : '🛒 أضف للسلة'}</button>
          <a class="ask-btn" target="_blank" rel="noopener" data-pid="${p.id}" aria-label="اسأل على واتساب"
             href="${esc(waLink(`أهلاً ${shopName()}، عايز ${hasPrice ? 'أطلب' : 'أسأل على'}: ${p.name}`))}">💬</a>
        </div>
      </div>
    </article>`;
}

function renderProducts() {
  const list = filtered();
  $('#productsGrid').innerHTML = list.slice(0, shown).map(cardHtml).join('') || `<p class="empty">مفيش منتج بالاسم ده، اسألنا واتساب وهنرد عليك.</p>`;
  $('#prodCount').textContent = countLabel(list.length);
  $('#moreBtn').hidden = list.length <= shown;
}

/* ---------- product page (#p-ID) ---------- */
let pvScroll = 0, pvFrom = '', lastHash = location.hash;
function productIdFromHash() { const m = location.hash.match(/^#p-(\d+)$/); return m ? m[1] : null; }
function priceBlock(p) {
  const hasPrice = showPrices() && p.price != null, offer = hasPrice && onOffer(p);
  if (offer) return `<div class="pv-price"><b>${money(p.offer_price)}</b><s>بدل ${money(p.price)}</s></div>${p.offer_until ? `<p class="p-until">العرض لحد ${shortDate(p.offer_until)}</p>` : ''}${webLine(p)}`;
  return hasPrice ? `<div class="pv-price"><b>${money(p.price)}</b></div>${webLine(p)}` : '<div class="pv-price"><span class="p-ask">اسأل على السعر واتساب</span></div>';
}
function showProduct(id) {
  const p = productById(id);
  const view = $('#productView');
  if (!p) { if (PRODUCTS.length) { view.innerHTML = `<div class="container pv-missing"><p>المنتج ده مش موجود دلوقتي.</p><a class="btn btn-gold" href="#products">شوف كل المنتجات</a></div>`; } }
  else {
    const pics = [p.image_path, ...(p.images || [])].filter(Boolean).map(window.khImg);
    const cat = CATS.find(c => c.id === p.category_id);
    const specs = (p.specs || '').split('\n').map(x => x.trim()).filter(Boolean);
    const hasPrice = showPrices() && p.price != null;
    const related = PRODUCTS.filter(x => x.category_id === p.category_id && x.id !== p.id)
      .sort((a, b) => (!!b.image_path) - (!!a.image_path)).slice(0, 4);
    view.innerHTML = `
    <div class="container">
      <nav class="pv-crumbs"><a href="#products" data-back>‹ رجوع</a>${cat ? `<span>/</span><button type="button" data-cat="${esc(cat.id)}">${esc(cat.name)}</button>` : ''}</nav>
      <div class="pv-grid">
        <div class="pv-gallery">
          <div class="pv-main${pics.length ? '' : ' p-wait'}">${onOffer(p) && hasPrice ? '<span class="p-badge">عرض</span>' : ''}
            ${pics.length ? `<img id="pvMain" src="${esc(pics[0])}" alt="${esc(p.name)}">` : '<img src="images/logo.jpg" alt=""><span class="p-img-note">الصورة قريب</span>'}</div>
          ${pics.length > 1 ? `<div class="pv-thumbs">${pics.map((u, i) => `<button type="button" class="${i ? '' : 'active'}" data-pic="${esc(u)}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
        </div>
        <div class="pv-info">
          ${cat ? `<span class="badge">${esc(cat.name)}</span>` : ''}
          <h1 class="pv-name">${esc(p.name)}</h1>
          ${priceBlock(p)}
          <div class="pv-actions">
            <button type="button" class="btn btn-gold add-btn${CART[p.id] ? ' in-cart' : ''}" data-add="${p.id}">${CART[p.id] ? `✓ في السلة (${CART[p.id]})` : '🛒 أضف للسلة'}</button>
            <a class="btn btn-ghost" target="_blank" rel="noopener" data-pid="${p.id}"
               href="${esc(waLink(`أهلاً ${shopName()}، عايز ${hasPrice ? 'أطلب' : 'أسأل على'}: ${p.name}`))}">💬 اسأل واتساب</a>
          </div>
          ${p.description ? `<p class="pv-desc">${esc(p.description)}</p>` : ''}
          <div class="pv-box">
            <h2>المواصفات</h2>
            ${specs.length ? `<ul class="pv-specs">${specs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
              : '<p class="muted-txt">اسألنا على واتساب على أي تفصيلة في المنتج ده.</p>'}
          </div>
          <ul class="pv-notes">
            <li>🚚 ${esc(S.delivery || 'بنوصّل لأي مكان، وسعر التوصيل حسب المكان.')}</li>
            <li>🏪 تقدر تشوفه وتستلمه من المحل: ${esc(S.address || 'العاشر من رمضان')}</li>
          </ul>
        </div>
      </div>
      ${related.length ? `<section class="pv-related"><div class="block-head"><h2>منتجات شبهه</h2></div><div class="products-grid">${related.map(cardHtml).join('')}</div></section>` : ''}
    </div>`;
    document.title = `${p.name} | ${shopName()}`;
  }
  if (!document.body.classList.contains('pv-open')) { pvScroll = window.scrollY; pvFrom = lastHash; }
  document.body.classList.add('pv-open'); view.hidden = false;
  window.scrollTo(0, 0);
}
function closeProduct() {
  if (!document.body.classList.contains('pv-open')) return false;
  document.body.classList.remove('pv-open'); $('#productView').hidden = true;
  document.title = DEFAULT_TITLE;
  return true;
}
const DEFAULT_TITLE = document.title;
function route() {
  const id = productIdFromHash();
  if (id) { if (PRODUCTS.length) showProduct(id); }
  else if (closeProduct()) {
    const t = location.hash && document.getElementById(location.hash.slice(1));
    if (location.hash === pvFrom || !t) window.scrollTo(0, pvScroll); else t.scrollIntoView();
  }
  lastHash = location.hash;
}

async function load() {
  try {
    const [s, c, p] = await Promise.all([
      db.from('settings').select('key,value'),
      db.from('categories').select('id,name,sort').order('sort'),
      db.from('products').select('id,name,category_id,description,price,offer_price,offer_until,image_path,images,specs,sort').eq('visible', true).order('sort').order('id'),
    ]);
    if (s.error || c.error || p.error) throw (s.error || c.error || p.error);
    S = Object.fromEntries(s.data.map(r => [r.key, r.value]));
    CATS = c.data; PRODUCTS = p.data;
    applySettings();
    $('#prodLoading').hidden = true;
  } catch (e) {
    $('#prodLoading').textContent = 'مقدرناش نحمّل المنتجات دلوقتي. كلمنا واتساب وهنرد عليك.';
  }
  renderFilters(); renderCatTiles(); renderProducts(); updateCartUI(); route();
}

/* ---------- anonymous visit stats (no personal data) ---------- */
const isOwner = () => Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token'));
function visitorId() {
  let v = localStorage.getItem('kh_vid');
  if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)).slice(0, 36); localStorage.setItem('kh_vid', v); }
  return v;
}
function track(kind, extra = {}) {
  try {
    if (isOwner()) return;
    db.from('site_events').insert({ kind, visitor: visitorId(), ...extra }).then(() => {}, () => {});
  } catch (e) {}
}
let searchTimer, lastSearch = '';
function trackSearch(q) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const t = q.trim().slice(0, 80);
    if (t.length >= 2 && t !== lastSearch) { lastSearch = t; track('search', { detail: t }); }
  }, 1500);
}

function sendContact(e) {
  e.preventDefault();
  const name = $('#cName').value.trim();
  const msg = $('#cMsg').value.trim();
  if (!name || !msg) return toast('اكتب اسمك ورسالتك الأول');
  const url = waLink(`أهلاً ${shopName()}، أنا ${name}\n${msg}`);
  track('contact');
  const w = window.open(url, '_blank');
  if (w) w.opener = null; else location.href = url;
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

document.addEventListener('DOMContentLoaded', () => {
  $('#year').textContent = new Date().getFullYear();
  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('.filter-btn'); if (!b) return;
    pickCat(b.dataset.cat, false);
  });
  ['#catBar', '#catGrid', '#footCats'].forEach(sel => {
    const box = $(sel); if (!box) return;
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) pickCat(b.dataset.cat, true); });
  });
  const bn = $('#bnChat');
  if (bn) bn.addEventListener('click', () => { const f = document.querySelector('.chat-float'); if (f) f.click(); });
  $('#prodSearch').addEventListener('input', (e) => {
    query = e.target.value; shown = PAGE;
    if (query.trim() && currentCat !== 'all') { currentCat = 'all'; renderFilters(); }
    renderProducts(); trackSearch(query);
  });
  $('#moreBtn').addEventListener('click', () => { shown += PAGE; renderProducts(); });
  $('#menuBtn').addEventListener('click', () => $('#mainNav').classList.toggle('open'));
  $$('#mainNav a').forEach(a => a.addEventListener('click', () => $('#mainNav').classList.remove('open')));
  document.addEventListener('click', (e) => {
    const nav = $('#mainNav');
    if (nav.classList.contains('open') && !e.target.closest('#mainNav') && !e.target.closest('#menuBtn')) nav.classList.remove('open');
  });
  window.addEventListener('scroll', () => { const nav = $('#mainNav'); if (nav.classList.contains('open') && window.scrollY > 0) nav.classList.remove('open'); }, { passive: true });
  $('#contactForm').addEventListener('submit', sendContact);
  $('#productsGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (b) addToCart(b.dataset.add); });
  $('#productView').addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]'); if (add) return addToCart(add.dataset.add);
    const th = e.target.closest('[data-pic]');
    if (th) { $('#pvMain').src = th.dataset.pic; $$('.pv-thumbs button').forEach(b => b.classList.toggle('active', b === th)); return; }
    const back = e.target.closest('[data-back]');
    if (back && history.length > 1 && sessionStorage.getItem('kh_inapp')) { e.preventDefault(); history.back(); return; }
    const c = e.target.closest('[data-cat]'); if (c) { location.hash = '#products'; pickCat(c.dataset.cat, true); }
  });
  window.addEventListener('hashchange', () => { sessionStorage.setItem('kh_inapp', '1'); route(); });
  $('#cartBtn').addEventListener('click', openCart);
  $('#cartClose').addEventListener('click', closeCart);
  $('#cartOverlay').addEventListener('click', closeCart);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });
  $('#cartItems').addEventListener('click', (e) => {
    const t = e.target.closest('button,a'); if (!t) return;
    if (t.dataset.inc) setQty(t.dataset.inc, (CART[t.dataset.inc] || 0) + 1);
    else if (t.dataset.dec) setQty(t.dataset.dec, (CART[t.dataset.dec] || 0) - 1);
    else if (t.dataset.del) setQty(t.dataset.del, 0);
    else if (t.hasAttribute('data-close-cart')) closeCart();
  });
  $('#cartForm').addEventListener('submit', sendOrder);
  window.addEventListener('storage', (e) => { if (e.key === 'kh_cart') { try { CART = JSON.parse(e.newValue || '{}') || {}; } catch (x) { CART = {}; } updateCartUI(); } });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="https://wa.me/"]'); if (!a) return;
    const pid = Number(a.dataset.pid);
    track('whatsapp', pid ? { product_id: pid } : {});
  });
  try { if (!sessionStorage.getItem('kh_seen')) { sessionStorage.setItem('kh_seen', '1'); track('visit'); } } catch (e) {}
  load();
});
}
