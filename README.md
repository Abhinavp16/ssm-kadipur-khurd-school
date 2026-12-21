# Saraswati Shishu Mandir, Kadipur Khurd — School Website & App

*Swayameva Mrugendrata* · स्वयमेव मृगेन्द्रता

A public school website, plus a learning portal for Nursery to Class 8 that can be installed on phones (PWA): live video classes with automatic attendance, chat with file sharing, homework, grade dashboards for parents, an attendance register, push notifications, the NCERT library with teacher notes, dark mode, offline mode and English/हिन्दी.

See **[PLAN.md](PLAN.md)** for the full plan and the Phase 2 (go-live) checklist.

## Run it

You need Node.js 20 or newer (tested on Node 24).

```powershell
npm install
npm start
```

- Website: http://localhost:3000
- Portal: http://localhost:3000/app

To start over with fresh demo data:

```powershell
npm run reset
```

### Demo logins — mobile number + password

Every demo account uses the password **`school123`** (the login screen also has one-tap demo buttons).

| Role | Mobile |
|---|---|
| Principal | 9000000001 |
| Manager | 9000000002 |
| Teacher — Science / Maths / Hindi & Sanskrit / English & SS | 9000000011 / 12 / 13 / 14 |
| Students | 910000 + class code + roll (2 digits). Class code is 01–08 for Class 1–8 and 91 / 92 / 93 for Nursery / LKG / UKG. E.g. 9100000601 (Class 6, roll 1), 9100000801 (Class 8, roll 1), 9100009101 (Nursery, roll 1) |
| Parents | the same pattern starting with 920000, e.g. 9200000601 (Class 6), 9200009101 (Nursery) |
| Pre-primary teacher | 9000000015 |

### How login works

- **Mobile number + password.** Passwords are stored as salted scrypt hashes, never in plain text.
- 5 wrong attempts lock that number for 5 minutes. The error never says whether the number or the password was wrong.
- **New person / forgotten password:** the principal or manager uses People → Add person or Reset password. The app makes a temporary password (e.g. `lotus-4827`) to give to the person. They must choose their own password on first login.
- Anyone can change their password in **Settings → Password**; their other devices are signed out.
- SMS OTP login is built but **switched off**; turn it on later with `OTP_LOGIN=true` once an SMS provider is connected. "Sign in with Google" appears only when `GOOGLE_CLIENT_ID` is set.

## Settings (environment variables)

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default 3000) |
| `DEMO_MODE=false` | Turn off demo extras (demo password hint and one-tap demo accounts) |
| `OTP_LOGIN=true` | Also allow SMS OTP login (needs an SMS provider in `server/index.js` → `/api/auth/otp`) |
| `GOOGLE_CLIENT_ID` | Turns on real "Sign in with Google" |
| `ICE_SERVERS` | JSON list of STUN/TURN servers for video across different networks, e.g. `[{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]` |
| `VAPID_SUBJECT` | Contact for Web Push, e.g. `mailto:office@yourschool.in` |
| `HTTPS_PORT` | HTTPS port (default 3443) if `data/certs/key.pem` and `cert.pem` exist |

### Camera on phones over Wi-Fi

Browsers only allow the camera on `localhost` or HTTPS. To test on phones on the same Wi-Fi, create a certificate (Git Bash has `openssl`), restart, and open `https://<computer-ip>:3443`:

```powershell
mkdir data\certs; openssl req -x509 -newkey rsa:2048 -nodes -keyout data/certs/key.pem -out data/certs/cert.pem -days 365 -subj "/CN=school-app"
```

## How it is built

```
server/
  index.js     Express API + Socket.IO (chat, presence, live-class signalling) + Web Push + NCERT book cache
  catalog.js   Classes (Nursery, LKG, UKG, 1–8), subjects per stage, official NCERT Class 1–8 books
  seed.js      Demo data (all names are made-up)
  db.js        JSON-file database (replace with PostgreSQL for production)
public/
  index.html   Public website        app.html   Portal shell
  sw.js        Offline support + push notifications
  js/core.js   Shared helpers         js/i18n.js  Hindi translations
  js/pages/    One file per screen (dashboard, classes, live, chat, homework, grades, attendance, notices, library, reader, analytics, people, settings)
data/          Created at runtime: db.json, uploaded files, cached NCERT PDFs, keys (keep private, back up)
```

- **Login**: OTP or Google account, only for numbers and emails the school has registered. Sessions use random tokens stored hashed. File links use short-lived signed tokens.
- **Files**: stored privately with random names. Each download checks that the person is allowed to see it (chat member, the class for that assignment, the student, parent or teacher for a submission). Size and type limits apply.
- **Video**: WebRTC with the teacher as the hub (teacher ↔ each student). This suits small classes; for 25+ students on video, use a media server (LiveKit or Jitsi) in Phase 2.
- **Automatic attendance**: the student's app checks the camera and face every 15 seconds on the device. No video is uploaded. When the class ends: **Present** = in class for at least 60% of the time with face or camera seen at least half the time; joining more than 10 minutes late = **Late**; otherwise **Absent**. Teachers can override in the register.
- **NCERT books**: chapter PDFs are fetched from ncert.nic.in by the server, because NCERT blocks showing them inside other sites. They are cached in `data/books/` and can be saved for offline reading.

## Publishing

- **Website on GitHub Pages:** `docs/` is a static copy of the public website (no server needed). Rebuild it after changing the website or the school details:

  ```powershell
  npm run build:pages
  ```

  GitHub Pages serves `docs/` from the `main` branch. GitHub Pages cannot run the Node.js server, so the **Login** button opens the hosted app (`APP_URL` in `scripts/build-pages.mjs`, currently the Render service) after waking it up.
- **Live links:** website https://abhinavp16.github.io/ssm-kadipur-khurd-school/ · app https://ssm-kadipur-khurd-school.onrender.com
- **The school app on Render (free):** `render.yaml` deploys the whole app (website, portal, API, live classes) as one web service in Singapore, rebuilt automatically on every push to `main`.
  - Free plan: it sleeps after 15 minutes without visitors (the first visit then takes about 30 seconds), and its disk is temporary, so data entered by users resets on restart while the demo data is recreated. For real school use, move to a paid plan with a persistent disk, or to a database.
  - Demo mode is on (`DEMO_MODE=true`): the login page shows the demo password so anyone with the link can try it. Set `DEMO_MODE=false` in Render before real use.
- **Any other Node.js host** (Railway, a VPS, the school's own computer): run `npm install` and `npm start` behind HTTPS.
