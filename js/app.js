/* ===== Khfaga Store | خفاجة ستور ===== */

const WA_NUMBER = '201007100312';   // 01007100312

/* أقسام الفلتر. عشان تضيف قسم جديد ضيفه هنا وفي products.js */
const CATS = [
  ['all', 'الكل'],
  ['acc_protect', 'جرابات واسكرينات'],
  ['chargers', 'شواحن'],
  ['cables', 'كابلات ووصلات'],
  ['audio', 'سماعات وسبيكرات'],
  ['watch', 'ساعات وأستراب'],
  ['car', 'إكسسوارات العربية'],
  ['storage', 'ميموري وفلاشات'],
  ['stands', 'ستاندات وتصوير'],
  ['pc', 'كمبيوتر'],
  ['dish', 'دش وريسيفر'],
  ['other', 'بطاريات موبايل'],
];

const PAGE = 24;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let currentCat = 'all', query = '', shown = PAGE;

function waLink(text) {
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}

function norm(s) {
  return s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
}

function filtered() {
  const q = norm(query.trim());
  return (window.PRODUCT_DATA || []).filter(p =>
    (currentCat === 'all' || p.c === currentCat) && (!q || norm(p.n).includes(q)));
}

function renderFilters() {
  $('#filters').innerHTML = CATS.map(([k, label]) =>
    `<button class="filter-btn${k === currentCat ? ' active' : ''}" data-cat="${k}">${label}</button>`).join('');
}

function renderProducts() {
  const list = filtered();
  const page = list.slice(0, shown);
  $('#productsGrid').innerHTML = page.map(p => `
    <article class="product">
      <div class="p-img${p.img ? ' p-photo' : ' p-wait'}">${p.img
        ? `<img src="${esc(p.img)}" alt="${esc(p.n)}" loading="lazy">`
        : `<img src="images/logo.jpg" alt="" loading="lazy"><span class="p-img-note">الصورة قريب</span>`}</div>
      <div class="p-body">
        <h3 class="p-name">${esc(p.n)}</h3>
        <a class="ask-btn" target="_blank" rel="noopener"
           href="${waLink('أهلاً خفاجة ستور، عايز أسأل على: ' + p.n)}">💬 اسأل على السعر</a>
      </div>
    </article>`).join('') || `<p class="empty">مفيش منتج بالاسم ده، اسألنا واتساب وهنرد عليك.</p>`;
  $('#prodCount').textContent = `${list.length} منتج`;
  $('#moreBtn').hidden = list.length <= shown;
}

function sendContact(e) {
  e.preventDefault();
  const name = $('#cName').value.trim();
  const msg = $('#cMsg').value.trim();
  if (!name || !msg) return toast('اكتب اسمك ورسالتك الأول');
  const url = waLink(`أهلاً خفاجة ستور، أنا ${name}\n${msg}`);
  const w = window.open(url, '_blank');
  if (w) w.opener = null;
  if (!w) location.href = url;
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

document.addEventListener('DOMContentLoaded', () => {
  $('#year').textContent = new Date().getFullYear();

  renderFilters();
  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('.filter-btn'); if (!b) return;
    currentCat = b.dataset.cat; shown = PAGE;
    renderFilters(); renderProducts();
  });
  $('#prodSearch').addEventListener('input', (e) => { query = e.target.value; shown = PAGE; renderProducts(); });
  $('#moreBtn').addEventListener('click', () => { shown += PAGE; renderProducts(); });

  $('#menuBtn').addEventListener('click', () => $('#mainNav').classList.toggle('open'));
  $$('#mainNav a').forEach(a => a.addEventListener('click', () => $('#mainNav').classList.remove('open')));

  $('#contactForm').addEventListener('submit', sendContact);

  renderProducts();
});
