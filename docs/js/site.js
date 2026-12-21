// Public website: bilingual text, dark mode, live notices/contact from the server, and the PWA install button.
import { ICONS } from './core.js';
const svg = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = svg(el.dataset.icon); });
const HI = {
  school: 'सरस्वती शिशु मंदिर', place: 'कादीपुर खुर्द', nav_about: 'परिचय', nav_academics: 'शिक्षा', nav_digital: 'डिजिटल परिसर', nav_notices: 'सूचनाएँ', nav_contact: 'संपर्क', login: 'लॉगिन',
  lead: 'जहाँ संस्कार मिलते हैं आधुनिक शिक्षा से। लाइव ऑनलाइन कक्षाएँ, एनसीईआरटी पुस्तकें, गृहकार्य, परिणाम और उपस्थिति — छात्रों, अभिभावकों और शिक्षकों के लिए एक ही ऐप में।',
  cta_login: 'स्कूल ऐप में लॉगिन करें', open_app: 'ऐप खोलें', cta_open: 'मेरा डैशबोर्ड खोलें', cta_explore: 'ऐप देखें', s_classes: 'कक्षाएँ', s_ncert: 'पुस्तकें ऐप में', s_live: 'ऑनलाइन कक्षाएँ', s_lang: 'द्विभाषी ऐप',
  about_h: 'चरित्र और आत्मविश्वास का निर्माण', motto_k: 'हमारा ध्येय वाक्य',
  motto_meaning: 'वन में सिंह का न कोई अभिषेक करता है, न कोई संस्कार। अपने पराक्रम से अर्जित शक्ति से वह स्वयं ही पशुओं का राजा बनता है। — हितोपदेश',
  acad_h: 'नर्सरी से कक्षा 8 तक', acad_p: 'नर्सरी, एलकेजी और यूकेजी में खेल-खेल में पढ़ाई, फिर कक्षा 1–8 के लिए हिन्दी और अंग्रेज़ी माध्यम में एनसीईआरटी पाठ्यक्रम — साथ में संस्कृत, कला और शारीरिक शिक्षा।',
  s_range: 'नर्सरी – 8', lbl_pre: 'पूर्व-प्राथमिक', lbl_prim: 'कक्षा 1 – 8', c_nur: 'नर्सरी', c_lkg: 'एलकेजी', c_ukg: 'यूकेजी', sub_evs: 'पर्यावरण अध्ययन',
  dig_h: 'हमारा स्कूल ऐप — पढ़ाई कभी न रुके',
  f1: 'लाइव वीडियो कक्षाएँ', f1p: 'कैमरा, माइक और स्क्रीन शेयर। पढ़ते समय उपस्थिति अपने आप लगती है।',
  f2: 'एनसीईआरटी पुस्तकें ऐप में', f2p: 'कक्षा 1–8 की सभी एनसीईआरटी पुस्तकें, अध्याय-वार, हमारे शिक्षकों के नोट्स के साथ। ऑफ़लाइन पढ़ने के लिए सेव करें।',
  f3: 'गृहकार्य और असाइनमेंट', f3p: 'शिक्षक कार्य देते हैं, छात्र फ़ोटो या PDF अपलोड करते हैं और ग्रेड व प्रतिक्रिया पाते हैं।',
  f4: 'अभिभावकों के लिए अंक', f4p: 'विषय-वार अंक, प्रगति चार्ट और उपस्थिति — हमेशा अद्यतन।',
  f5: 'सुरक्षित चैट', f5p: 'छात्र, अभिभावक और शिक्षक निजी रूप से बात करें और फ़ाइलें साझा करें।',
  f6: 'तुरंत सूचनाएँ', f6p: 'महत्वपूर्ण सूचनाएँ पुश नोटिफ़िकेशन से आती हैं। ऑफ़लाइन, हिन्दी-अंग्रेज़ी और डार्क मोड में भी।',
  inst_h: 'ऐप को अपने फ़ोन में इंस्टॉल करें', inst_p: 'फ़ोन पर: "Install" (एंड्रॉइड) या Share → "Add to Home Screen" (आईफ़ोन) दबाएँ।', inst_btn: 'ऐप इंस्टॉल करें',
  not_h: 'विद्यालय से नवीनतम', con_h: 'हमसे मिलें या संपर्क करें', adm_h: 'प्रवेश संबंधी जानकारी', adm_p: 'नर्सरी से कक्षा 8 तक प्रवेश की जानकारी के लिए कृपया विद्यालय कार्यालय से संपर्क करें।',
  dark_mode: 'डार्क मोड', nav_app: 'स्कूल ऐप', app_h: 'स्कूल ऐप खोलें', app_p: 'छात्र, अभिभावक और आचार्य अपने पंजीकृत मोबाइल नंबर और पासवर्ड से लॉगिन करते हैं। यह किसी भी ब्राउज़र में चलता है — कुछ डाउनलोड नहीं करना — और फ़ोन में इंस्टॉल भी हो सकता है।', app_open: 'स्कूल ऐप खोलें', copy_link: 'लिंक कॉपी करें', copied: 'कॉपी हो गया!', side_1: 'लाइव कक्षाएँ', side_2: 'एनसीईआरटी पुस्तकें', side_3: 'गृहकार्य', side_4: 'परिणाम व उपस्थिति', lbl_classes: 'कक्षाएँ', lbl_subjects: 'विषय', lbl_medium: 'हिन्दी व अंग्रेज़ी माध्यम · कक्षा 1–8 के लिए आधिकारिक एनसीईआरटी पुस्तकें',
  sub_hi: 'हिन्दी', sub_en: 'अंग्रेज़ी', sub_math: 'गणित', sub_sci: 'विज्ञान', sub_ss: 'सामाजिक विज्ञान', sub_sk: 'संस्कृत', sub_art: 'कला', sub_pe: 'शारीरिक शिक्षा', sub_voc: 'व्यावसायिक शिक्षा', no_notices: 'अभी कोई सूचना नहीं।', c_address: 'पता', c_phone: 'फ़ोन', c_email: 'ईमेल', c_tba: 'जल्द जोड़ा जाएगा', c_call: 'विद्यालय को फ़ोन करें', c_dir: 'रास्ता देखें', c_call_office: 'विद्यालय कार्यालय को फ़ोन करें',
};
let lang = localStorage.getItem('ssm_lang') || 'en';
const EN = {};
document.querySelectorAll('[data-i18n]').forEach((el) => { EN[el.dataset.i18n] ||= el.textContent; });
Object.assign(EN, { open_app: 'Open app', cta_open: 'Go to my dashboard' });
// Already logged in on this device? Login buttons become "Open app".
if (localStorage.getItem('ssm_token')) document.querySelectorAll('[data-auth]').forEach((el) => { el.dataset.i18n = el.dataset.auth; });
const tx = (k, fallback) => (lang === 'hi' ? HI[k] : EN[k]) || fallback || k;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let site = {};

function apply() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = tx(el.dataset.i18n); });
  document.getElementById('langBtn').textContent = lang === 'hi' ? 'EN' : 'हिं';
  renderDynamic();
}
function renderDynamic() {
  document.getElementById('aboutText').textContent = site.about || '';
  const list = site.announcements || [];
  document.getElementById('noticeList').innerHTML = list.length
    ? list.map((a) => `<article class="card notice"><div class="notice-top"><span class="notice-ic">${svg('megaphone')}</span><time>${new Date(a.createdAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</time></div><h3>${esc(a.title)}</h3><p>${esc(a.body)}</p></article>`).join('')
    : `<p class="muted">${esc(tx('no_notices', 'No notices right now.'))}</p>`;
  // Contact card: address, click-to-call phone, email and a directions link. Details come from Settings → School website details.
  const tba = `<span class="tba">${esc(tx('c_tba', 'To be added'))}</span>`;
  const tel = (site.phone || '').replace(/[^\d+]/g, '');
  const mapQ = encodeURIComponent([site.schoolName || 'Saraswati Shishu Mandir', site.address || site.place].filter(Boolean).join(', '));
  const row = (ic, label, value) => `<div class="c-row"><span class="c-ic">${svg(ic)}</span><div><small>${esc(label)}</small><b>${value}</b></div></div>`;
  document.getElementById('contactInfo').innerHTML =
    row('mapPin', tx('c_address', 'Address'), site.address ? esc(site.address) : tba)
    + row('phone', tx('c_phone', 'Phone'), tel ? `<a href="tel:${esc(tel)}">${esc(site.phone)}</a>` : tba)
    + (site.email ? row('mail', tx('c_email', 'Email'), `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`) : '')
    + `<div class="row wrap">${tel ? `<a class="btn primary" href="tel:${esc(tel)}">${svg('phone')} ${esc(tx('c_call', 'Call school'))}</a>` : ''}<a class="btn outline" href="https://www.google.com/maps/search/?api=1&query=${mapQ}" target="_blank" rel="noopener">${svg('mapPin')} ${esc(tx('c_dir', 'Get directions'))}</a></div>`;
  const adm = document.getElementById('admCall');
  adm.classList.toggle('hidden', !tel);
  if (tel) adm.href = `tel:${tel}`;
}

// Phone menu: opens the section links as a panel; closes on choice, outside tap or Escape.
const menuBtn = document.getElementById('menuBtn'), links = document.getElementById('siteLinks');
const setMenu = (open) => { links.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.innerHTML = svg(open ? 'x' : 'menu'); };
menuBtn.onclick = (e) => { e.stopPropagation(); setMenu(!links.classList.contains('open')); };
links.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('click', (e) => { if (links.classList.contains('open') && !links.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
document.getElementById('langBtn').onclick = () => { lang = lang === 'hi' ? 'en' : 'hi'; localStorage.setItem('ssm_lang', lang); apply(); };
document.getElementById('themeBtn2').onclick = () => document.getElementById('themeBtn').click();
document.getElementById('themeBtn').onclick = () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  localStorage.setItem('ssm_theme', dark ? 'dark' : 'light');
};
document.getElementById('year').textContent = new Date().getFullYear();

let deferred = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; document.getElementById('installBtn').classList.remove('hidden'); });
document.getElementById('installBtn').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; document.getElementById('installBtn').classList.add('hidden'); };
// STATIC = the GitHub Pages copy (no server): read site.json and skip the offline worker.
const STATIC = !!document.querySelector('meta[name="ssm-static"]');
if (!STATIC && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// School app link: the same server here; on GitHub Pages the hosted app's address comes from a meta tag.
const APP = STATIC ? (document.querySelector('meta[name="ssm-app-url"]')?.content || '') : location.origin;
const appLink = document.getElementById('appUrl');
if (APP) appLink.textContent = APP.replace(/^https?:\/\//, '') + '/app';
else document.getElementById('appUrlRow').classList.add('hidden');
document.getElementById('copyApp').onclick = async (e) => {
  const btn = e.currentTarget;
  try { await navigator.clipboard.writeText(APP + '/app'); btn.textContent = tx('copied', 'Copied!'); setTimeout(() => { btn.textContent = tx('copy_link', 'Copy link'); }, 2000); } catch { /* clipboard blocked */ }
};
fetch(STATIC ? 'site.json' : '/api/public/site').then((r) => r.json()).then((d) => { site = d; renderDynamic(); }).catch(() => {});
apply();
