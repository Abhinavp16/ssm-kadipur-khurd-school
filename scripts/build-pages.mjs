// Builds a static copy of the public website into docs/ for GitHub Pages.
// GitHub Pages can't run the Node.js server, so:
//   - school details come from docs/site.json instead of /api/public/site
//   - "Login" opens docs/app.html, which wakes the hosted app (APP_URL) and then opens it
//   - all links are relative, because Pages serves the site from /<repo>/
// Usage: npm run build:pages
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const OUT = path.join(ROOT, 'docs');
// The live school app (Render). Set APP_URL='' to show a "coming soon" page instead.
const APP_URL = process.env.APP_URL ?? 'https://ssm-kadipur-khurd-school.onrender.com';

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const copy = (rel) => { fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true }); fs.copyFileSync(path.join(PUB, rel), path.join(OUT, rel)); };
['css/app.css', 'css/site.css', 'js/site.js', 'js/core.js', 'js/i18n.js', 'js/theme-init.js',
  'assets/logo-round.png', 'assets/logo.webp', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-180.png'].forEach(copy);

// ---- index.html: relative links, static flag, Login -> app.html ----
let html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
html = html
  .replaceAll('href="/app"', 'href="app.html"')
  .replace(/(href|src)="\/(?!\/)/g, '$1="')
  .replace('<meta name="theme-color"', `<meta name="ssm-static" content="1">${APP_URL ? `\n  <meta name="ssm-app-url" content="${APP_URL}">` : ''}\n  <meta name="theme-color"`);
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// ---- school details for the website (no server on Pages) ----
let settings = {};
const dbFile = path.join(ROOT, 'data', 'db.json');
if (fs.existsSync(dbFile)) settings = JSON.parse(fs.readFileSync(dbFile, 'utf8')).settings || {};
const pick = ({ schoolName, place, motto, mottoHi, about, address, phone, email }) => ({ schoolName, place, motto, mottoHi, about, address, phone, email });
const defaults = {
  schoolName: 'Saraswati Shishu Mandir', place: 'Kadipur Khurd', motto: 'Swayameva Mrugendrata', mottoHi: 'स्वयमेव मृगेन्द्रता',
  about: 'Saraswati Shishu Mandir, Kadipur Khurd nurtures children from Nursery to Class 8 with strong values, discipline and modern learning. Our motto, “Swayameva Mrugendrata”, reminds every child that true strength comes from one\'s own effort.',
  address: 'Kadipur Khurd, District Sultanpur, Uttar Pradesh', phone: '+91 96211 05708', email: 'ssmkadipurkhurd@gmail.com',
};
const site = {
  ...defaults, ...Object.fromEntries(Object.entries(pick(settings)).filter(([, v]) => v !== undefined && v !== '')),
  // Only a true statement about the website itself — sample notices from the demo data are not published.
  announcements: [{ id: 'web', title: 'Our new school website is online', body: APP_URL ? 'Welcome! Learn about our school, classes and subjects here. A demo of the school app for online classes, homework and results is open — tap Login to try it.' : 'Welcome! Learn about our school, classes and subjects here. The school app for online classes, homework and results is coming soon.', createdAt: Date.now() }],
};
fs.writeFileSync(path.join(OUT, 'site.json'), JSON.stringify(site, null, 2));

// ---- install manifest with relative paths ----
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({
  name: `${site.schoolName}, ${site.place}`, short_name: 'SSM Kadipur', start_url: './', scope: './', display: 'standalone',
  background_color: '#f5f6fb', theme_color: '#1f3a93', lang: 'en',
  icons: [{ src: 'assets/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'assets/icon-512.png', sizes: '512x512', type: 'image/png' }],
}, null, 2));

// ---- Login page: wakes the hosted app (free servers sleep) and opens it; or "coming soon" if no APP_URL ----
const appBody = APP_URL ? `
      <span class="kicker">School app</span>
      <h1>Opening the school app…</h1>
      <div class="spinner" style="margin:18px auto"></div>
      <p>The free server may take up to a minute to wake up the first time. Please wait — it opens by itself.</p>
      <p class="hi">स्कूल ऐप खुल रहा है… पहली बार इसमें एक मिनट तक लग सकता है।</p>
      <a class="btn primary lg" href="${APP_URL}/app">Open now</a>
      <p class="tiny muted" style="margin-top:14px"><a href="./">← Back to the school website</a></p>
      <script>
        var app = ${JSON.stringify(APP_URL)};
        var go = function () { location.replace(app + '/app'); };
        fetch(app + '/api/auth/config', { mode: 'no-cors', cache: 'no-store' }).then(go, go);
        setTimeout(go, 60000);
      </script>` : `
      <span class="kicker">School app</span>
      <h1>Coming soon</h1>
      <p>Online classes, homework, grades, attendance, chat and the NCERT library will open here once the school app goes live.
        Students, parents and teachers will get their login details from the school office.</p>
      <p class="hi">स्कूल ऐप जल्द शुरू होगा। लॉगिन विवरण विद्यालय कार्यालय से मिलेंगे।</p>
      <a class="btn primary lg" href="./">← Back to the school website</a>`;
fs.writeFileSync(path.join(OUT, 'app.html'), `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>School app — ${site.schoolName}, ${site.place}</title>
  <meta name="theme-color" content="#1f3a93">
  <link rel="icon" href="assets/icon-192.png">
  <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=cabinet-grotesk@400,500,700,800&display=swap">
  <link rel="stylesheet" href="css/app.css">
  <link rel="stylesheet" href="css/site.css">
  <script src="js/theme-init.js"></script>
  <style>
    .soon { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .soon .card { max-width: 520px; text-align: center; padding: 32px 26px; }
    .soon img { width: 96px; height: 96px; margin: 0 auto 14px; }
    .soon h1 { font-size: 1.7rem; margin: 0 0 10px; }
    .soon p { color: var(--muted); }
    .soon .hi { font-size: .95rem; }
  </style>
</head>
<body class="site">
  <main class="soon">
    <div class="card">
      <img src="assets/logo-round.png" alt="School logo">${appBody}
    </div>
  </main>
</body>
</html>
`);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`Built GitHub Pages site in docs/ (${fs.readdirSync(OUT).length} entries).`);
