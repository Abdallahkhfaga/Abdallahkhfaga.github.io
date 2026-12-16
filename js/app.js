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

function applySettings() {
  const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.textContent = v; };
  set('heroTitle', S.tagline);
  set('heroSub', S.hero_sub);
  set('aboutText', S.about);
  set('addressText', S.address);
  set('hoursText', S.hours);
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
  const all = [['all', 'الكل'], ...CATS.map(c => [c.id, c.name])];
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
      <small>${counts[c.id].toLocaleString('ar-EG')} منتج</small>
    </button>`).join('');
  const foot = $('#footCats');
  if (foot) foot.innerHTML = CATS.filter(c => counts[c.id]).slice(0, 6).map(c =>
    `<li><button data-cat="${esc(c.id)}">${esc(c.name)}</button></li>`).join('');
}

function pickCat(cat, scroll) {
  currentCat = cat; shown = PAGE; renderFilters(); renderProducts();
  if (scroll) document.getElementById('products').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function filtered() {
  const q = norm(query.trim());
  return PRODUCTS.filter(p => (currentCat === 'all' || p.category_id === currentCat) && (!q || norm(p.name).includes(q)));
}

function renderProducts() {
  const list = filtered();
  const showPrices = S.show_prices === 'yes';
  $('#productsGrid').innerHTML = list.slice(0, shown).map(p => {
    const hasPrice = showPrices && p.price != null;
    return `
    <article class="product">
      <div class="p-img${p.image_path ? ' p-photo' : ' p-wait'}">${p.image_path
        ? `<img src="${esc(window.khImg(p.image_path))}" alt="${esc(p.name)}" loading="lazy">`
        : `<img src="images/logo.jpg" alt="" loading="lazy"><span class="p-img-note">الصورة قريب</span>`}</div>
      <div class="p-body">
        <h3 class="p-name">${esc(p.name)}</h3>
        ${p.description ? `<p class="p-desc">${esc(p.description)}</p>` : ''}
        <div class="p-foot">
          ${hasPrice ? `<span class="p-price">${Number(p.price).toLocaleString('ar-EG')} ج.م</span>` : '<span class="p-ask">اسأل على السعر</span>'}
          <a class="ask-btn" target="_blank" rel="noopener" data-pid="${p.id}" aria-label="${hasPrice ? 'اطلب على واتساب' : 'اسأل على السعر'}"
             href="${esc(waLink(`أهلاً ${shopName()}، عايز ${hasPrice ? 'أطلب' : 'أسأل على'}: ${p.name}`))}">💬</a>
        </div>
      </div>
    </article>`;
  }).join('') || `<p class="empty">مفيش منتج بالاسم ده، اسألنا واتساب وهنرد عليك.</p>`;
  $('#prodCount').textContent = `${list.length} منتج`;
  $('#moreBtn').hidden = list.length <= shown;
}

async function load() {
  try {
    const [s, c, p] = await Promise.all([
      db.from('settings').select('key,value'),
      db.from('categories').select('id,name,sort').order('sort'),
      db.from('products').select('id,name,category_id,description,price,image_path,sort').eq('visible', true).order('sort').order('id'),
    ]);
    if (s.error || c.error || p.error) throw (s.error || c.error || p.error);
    S = Object.fromEntries(s.data.map(r => [r.key, r.value]));
    CATS = c.data; PRODUCTS = p.data;
    applySettings();
    $('#prodLoading').hidden = true;
  } catch (e) {
    $('#prodLoading').textContent = 'مقدرناش نحمّل المنتجات دلوقتي. كلمنا واتساب وهنرد عليك.';
  }
  renderFilters(); renderCatTiles(); renderProducts();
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
  $('#prodSearch').addEventListener('input', (e) => { query = e.target.value; shown = PAGE; renderProducts(); trackSearch(query); });
  $('#moreBtn').addEventListener('click', () => { shown += PAGE; renderProducts(); });
  $('#menuBtn').addEventListener('click', () => $('#mainNav').classList.toggle('open'));
  $$('#mainNav a').forEach(a => a.addEventListener('click', () => $('#mainNav').classList.remove('open')));
  $('#contactForm').addEventListener('submit', sendContact);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="https://wa.me/"]'); if (!a) return;
    const pid = Number(a.dataset.pid);
    track('whatsapp', pid ? { product_id: pid } : {});
  });
  try { if (!sessionStorage.getItem('kh_seen')) { sessionStorage.setItem('kh_seen', '1'); track('visit'); } } catch (e) {}
  load();
});
}
