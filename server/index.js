// Saraswati Shishu Mandir — school app server
// Express REST API + Socket.IO (chat, presence, live-class signalling) + Web Push + NCERT book cache.
import express from 'express';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import multer from 'multer';
import webpush from 'web-push';
import { createDb, newId } from './db.js';
import { seed } from './seed.js';
import { CATALOG, findBook, parseBookFile, SUBJECTS, SUBJECTS_BY_CLASS, subjectsFor, EXAMS, CLASS_NUMS, BOOK_CLASSES, PRE_PRIMARY } from './catalog.js';
import { hashPassword, checkPassword, tempPassword, passwordProblem, DUMMY_HASH, DEMO_PASSWORD, MIN_PASSWORD } from './passwords.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const UPLOADS = path.join(DATA, 'uploads');
const BOOKS = path.join(DATA, 'books');
for (const d of [DATA, UPLOADS, BOOKS]) fs.mkdirSync(d, { recursive: true });

const PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const DEMO = process.env.DEMO_MODE !== 'false';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const ICE_SERVERS = process.env.ICE_SERVERS ? JSON.parse(process.env.ICE_SERVERS) : [];
const OTP_LOGIN = process.env.OTP_LOGIN === 'true'; // SMS OTP login is off for now: mobile number + password

// ncert.nic.in uses Let's Encrypt's newer "Root YE" chain, which Node's bundled CA list (and some servers'
// system lists) don't include yet. Trust Node's list + the operating system's store + the public certificates
// shipped in server/ca-certs/. Certificate checks stay ON.
try {
  if (tls.getCACertificates && tls.setDefaultCACertificates) {
    const caDir = path.join(__dirname, 'ca-certs');
    const extra = fs.existsSync(caDir) ? fs.readdirSync(caDir).filter((f) => f.endsWith('.pem')).map((f) => fs.readFileSync(path.join(caDir, f), 'utf8')) : [];
    tls.setDefaultCACertificates([...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system'), ...extra])]);
  }
} catch (e) { console.warn('Could not load extra certificates:', e.message); }

const db = createDb(path.join(DATA, 'db.json'), seed, { reset: process.argv.includes('--reset') });
const D = db.data;
const save = db.save;
if (DEMO && D.users.some((u) => !u.passwordHash)) {
  const h = hashPassword(DEMO_PASSWORD);
  for (const u of D.users) if (!u.passwordHash) { u.passwordHash = h; u.mustChangePassword = false; }
  save();
}

// ---------- secrets & push keys ----------
const secretFile = path.join(DATA, 'secret.key');
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'));
const SECRET = fs.readFileSync(secretFile, 'utf8').trim();

const vapidFile = path.join(DATA, 'vapid.json');
if (!fs.existsSync(vapidFile)) fs.writeFileSync(vapidFile, JSON.stringify(webpush.generateVAPIDKeys()));
const VAPID = JSON.parse(fs.readFileSync(vapidFile, 'utf8'));
webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', VAPID.publicKey, VAPID.privateKey);

// ---------- helpers ----------
const now = () => Date.now();
const pad = (n) => String(n).padStart(2, '0');
const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const userById = (id) => D.users.find((u) => u.id === id);
const isAdmin = (u) => u?.role === 'principal' || u?.role === 'manager';
const isStaff = (u) => isAdmin(u) || u?.role === 'teacher';
const studentsOf = (classNum) => D.users.filter((u) => u.role === 'student' && u.active !== false && u.classNum === classNum).sort((a, b) => (a.roll || 0) - (b.roll || 0));
const classNumsFor = (u) => {
  if (u.role === 'student') return [u.classNum];
  if (u.role === 'parent') return [...new Set((u.childIds || []).map((id) => userById(id)?.classNum).filter(Boolean))];
  return CLASS_NUMS;
};
const canSeeClass = (u, classNum) => isStaff(u) || classNumsFor(u).includes(Number(classNum));
const canSeeStudent = (u, sid) => isStaff(u) || u.id === sid || (u.childIds || []).includes(sid);
const str = (v, max = 5000) => String(v ?? '').trim().slice(0, max);

function publicUser(u, viewer) {
  if (!u) return null;
  const out = { id: u.id, name: u.name, role: u.role, color: u.color, classNum: u.classNum, roll: u.roll, subjects: u.subjects, childIds: u.childIds, active: u.active !== false };
  if (viewer && (isStaff(viewer) || viewer.id === u.id)) { out.phone = u.phone; out.email = u.email; }
  return out;
}

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const need = (cond, status, msg) => { if (!cond) throw new HttpError(status, msg); };

// Session tokens (stored hashed) + short-lived signed media tokens for <iframe>/<a> file URLs.
function createSession(u) {
  const token = crypto.randomBytes(32).toString('hex');
  D.sessions = D.sessions.filter((s) => s.expiresAt > now());
  D.sessions.push({ hash: sha(token), userId: u.id, createdAt: now(), expiresAt: now() + 7 * 86400e3 }); // sessions last 7 days
  save();
  return token;
}
function userFromToken(token) {
  if (!token) return null;
  const h = sha(token);
  const s = D.sessions.find((x) => x.hash === h && x.expiresAt > now());
  const u = s && userById(s.userId);
  return u && u.active !== false ? u : null;
}
function mediaToken(u) {
  const exp = now() + 12 * 3600e3;
  const body = `${u.id}.${exp}`;
  return `${body}.${crypto.createHmac('sha256', SECRET).update(body).digest('hex').slice(0, 32)}`;
}
function userFromMediaToken(mt) {
  const [id, exp, sig] = String(mt || '').split('.');
  if (!id || !exp || !sig || Number(exp) < now()) return null;
  const good = crypto.createHmac('sha256', SECRET).update(`${id}.${exp}`).digest('hex').slice(0, 32);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  const u = userById(id);
  return u && u.active !== false ? u : null;
}

// ---------- app ----------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind the hosting platform's proxy: real client IP and HTTPS detection
app.use((req, res, next) => {
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self)');
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

const auth = (req, res, next) => {
  const h = req.headers.authorization || '';
  const u = h.startsWith('Bearer ') ? userFromToken(h.slice(7)) : null;
  if (!u) return res.status(401).json({ error: 'unauthorized' });
  req.user = u; next();
};
const authMedia = (req, res, next) => {
  const h = req.headers.authorization || '';
  const u = (h.startsWith('Bearer ') && userFromToken(h.slice(7))) || userFromMediaToken(req.query.mt);
  if (!u) return res.status(401).json({ error: 'unauthorized' });
  req.user = u; next();
};
const staffOnly = (req, res, next) => (isStaff(req.user) ? next() : res.status(403).json({ error: 'forbidden' }));
const adminOnly = (req, res, next) => (isAdmin(req.user) ? next() : res.status(403).json({ error: 'forbidden' }));

// ---------- health check (used by the hosting platform) ----------
app.get('/healthz', (req, res) => res.json({ ok: true, uptime: Math.round(process.uptime()) }));

// ---------- public website ----------
app.get('/api/public/site', (req, res) => {
  const { schoolName, place, motto, mottoHi, about, address, phone, email } = D.settings;
  res.json({
    schoolName, place, motto, mottoHi, about, address, phone, email,
    announcements: D.announcements.filter((a) => a.public).sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)
      .map(({ id, title, body, createdAt }) => ({ id, title, body, createdAt })),
    counts: { students: D.users.filter((u) => u.role === 'student' && u.active !== false).length, teachers: D.users.filter((u) => u.role === 'teacher' && u.active !== false).length },
  });
});

// ---------- auth ----------
const otps = new Map(); // phone -> { code, exp, tries, sentAt }
const normPhone = (p) => { const d = String(p || '').replace(/\D/g, ''); const t = d.length > 10 ? d.slice(-10) : d; return /^[6-9]\d{9}$/.test(t) ? t : null; };

app.get('/api/auth/config', (req, res) => res.json({ demoMode: DEMO, googleClientId: GOOGLE_CLIENT_ID, demoPassword: DEMO ? DEMO_PASSWORD : undefined, minPassword: MIN_PASSWORD, otp: OTP_LOGIN }));

// Mobile number + password.
// - Same message for an unknown number or a wrong password, and the same work for both (no timing hint).
// - 5 wrong attempts lock that number for 15 minutes.
// - 20 failed attempts from one network within 15 minutes pause logins from that network.
const LOCK_MS = 15 * 60e3;
const failures = new Map(); // phone -> { count, until, last }
const ipFailures = new Map(); // ip -> { count, since }
setInterval(() => {
  const t = now();
  for (const [k, v] of failures) if ((v.until || v.last + LOCK_MS) < t) failures.delete(k);
  for (const [k, v] of ipFailures) if (t - v.since > LOCK_MS) ipFailures.delete(k);
}, 10 * 60e3).unref();
app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  const fi = ipFailures.get(ip);
  if (fi && now() - fi.since < LOCK_MS && fi.count >= 20) throw new HttpError(429, 'ip_locked');
  const phone = normPhone(req.body.phone);
  need(phone, 400, 'invalid_phone');
  const f = failures.get(phone);
  if (f?.until && f.until > now()) throw new HttpError(429, 'locked');
  const user = D.users.find((u) => u.phone === phone && u.active !== false);
  const ok = checkPassword(req.body.password, user?.passwordHash || DUMMY_HASH) && !!user;
  if (!ok) {
    const recent = f && !f.until && now() - f.last < LOCK_MS; // wrong tries count within a 15-minute window
    const count = (recent ? f.count : 0) + 1;
    failures.set(phone, { count, until: count >= 5 ? now() + LOCK_MS : 0, last: now() });
    const cur = fi && now() - fi.since < LOCK_MS ? fi : { count: 0, since: now() };
    ipFailures.set(ip, { count: cur.count + 1, since: cur.since });
    throw new HttpError(401, count >= 5 ? 'locked' : 'wrong_login');
  }
  failures.delete(phone);
  res.json({ token: createSession(user), user: publicUser(user, user), mustChangePassword: !!user.mustChangePassword });
});

// Change your own password (current password not needed right after a reset, when a new one is required).
app.post('/api/auth/password', auth, (req, res) => {
  const u = req.user;
  const next = String(req.body.next || '');
  const bad = passwordProblem(next, u);
  need(!bad, 400, bad);
  need(u.mustChangePassword || checkPassword(req.body.current, u.passwordHash), 400, 'wrong_current_password');
  need(!checkPassword(next, u.passwordHash), 400, 'same_password');
  u.passwordHash = hashPassword(next);
  u.mustChangePassword = false;
  const mine = sha((req.headers.authorization || '').slice(7));
  D.sessions = D.sessions.filter((x) => x.userId !== u.id || x.hash === mine); // sign out other devices
  save();
  res.json({ ok: true });
});

app.post('/api/auth/otp', (req, res) => {
  need(OTP_LOGIN, 404, 'not_found');
  const phone = normPhone(req.body.phone);
  need(phone, 400, 'invalid_phone');
  const user = D.users.find((u) => u.phone === phone && u.active !== false);
  need(user, 404, 'not_registered');
  const prev = otps.get(phone);
  need(!prev || now() - prev.sentAt > 20e3, 429, 'wait_before_retry');
  const code = String(crypto.randomInt(100000, 1000000));
  otps.set(phone, { code, exp: now() + 5 * 60e3, tries: 0, sentAt: now() });
  // Production: send `code` by SMS here (MSG91 / Twilio / Firebase Auth).
  console.log(`[otp] ${phone} -> ${code}`);
  res.json({ ok: true, demoOtp: DEMO ? code : undefined });
});

app.post('/api/auth/verify', (req, res) => {
  need(OTP_LOGIN, 404, 'not_found');
  const phone = normPhone(req.body.phone);
  const rec = phone && otps.get(phone);
  need(rec && rec.exp > now(), 400, 'otp_expired');
  rec.tries++;
  need(rec.tries <= 5, 429, 'too_many_attempts');
  need(String(req.body.otp || '').trim() === rec.code, 400, 'wrong_otp');
  otps.delete(phone);
  const user = D.users.find((u) => u.phone === phone && u.active !== false);
  need(user, 404, 'not_registered');
  res.json({ token: createSession(user), user: publicUser(user, user) });
});

app.post('/api/auth/google', async (req, res) => {
  let email = null;
  if (GOOGLE_CLIENT_ID && req.body.credential) {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(req.body.credential)}`);
    const info = r.ok ? await r.json() : null;
    need(info && info.aud === GOOGLE_CLIENT_ID && (info.email_verified === true || info.email_verified === 'true'), 401, 'google_failed');
    email = info.email.toLowerCase();
  } else {
    throw new HttpError(400, 'google_not_configured');
  }
  const user = D.users.find((u) => u.email && u.email.toLowerCase() === email && u.active !== false);
  need(user, 404, 'not_registered');
  res.json({ token: createSession(user), user: publicUser(user, user) });
});

app.post('/api/auth/logout', auth, (req, res) => {
  const h = sha((req.headers.authorization || '').slice(7));
  D.sessions = D.sessions.filter((s) => s.hash !== h);
  save();
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => {
  const u = req.user;
  res.json({
    user: publicUser(u, u),
    mustChangePassword: !!u.mustChangePassword,
    children: (u.childIds || []).map((id) => publicUser(userById(id), u)),
    mt: mediaToken(u),
    settings: D.settings,
    config: { iceServers: ICE_SERVERS, demoMode: DEMO, vapidPublicKey: VAPID.publicKey },
    meta: { subjects: SUBJECTS, subjectsByClass: SUBJECTS_BY_CLASS, exams: EXAMS, classNums: CLASS_NUMS, preprimary: PRE_PRIMARY, bookClasses: BOOK_CLASSES },
  });
});

// ---------- settings & people ----------
app.put('/api/settings', auth, adminOnly, (req, res) => {
  for (const k of ['schoolName', 'place', 'motto', 'mottoHi', 'about', 'address', 'phone', 'email']) {
    if (k in req.body) D.settings[k] = str(req.body[k], 2000);
  }
  save();
  res.json(D.settings);
});

function visibleUsers(viewer) {
  if (isStaff(viewer)) return D.users;
  if (viewer.role === 'student') return D.users.filter((u) => isStaff(u) || (u.role === 'student' && u.classNum === viewer.classNum));
  if (viewer.role === 'parent') return D.users.filter((u) => isStaff(u) || (viewer.childIds || []).includes(u.id));
  return [];
}
app.get('/api/users', auth, (req, res) => {
  let list = visibleUsers(req.user);
  if (req.query.role) list = list.filter((u) => u.role === req.query.role);
  if (req.query.classNum) list = list.filter((u) => u.classNum === Number(req.query.classNum));
  if (!isAdmin(req.user)) list = list.filter((u) => u.active !== false);
  res.json(list.map((u) => publicUser(u, req.user)));
});

function applyUserFields(u, b) {
  if ('name' in b) { u.name = str(b.name, 80); need(u.name, 400, 'name_required'); }
  if ('role' in b) { need(['principal', 'manager', 'teacher', 'student', 'parent'].includes(b.role), 400, 'bad_role'); u.role = b.role; }
  if ('phone' in b) {
    const p = normPhone(b.phone); need(p, 400, 'invalid_phone');
    need(!D.users.some((x) => x.id !== u.id && x.phone === p), 409, 'phone_taken'); u.phone = p;
  }
  if ('email' in b) {
    const e = str(b.email, 200).toLowerCase();
    need(!e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), 400, 'invalid_email');
    need(!e || !D.users.some((x) => x.id !== u.id && x.email?.toLowerCase() === e), 409, 'email_taken'); u.email = e;
  }
  if (u.role === 'student') { u.classNum = Number(b.classNum ?? u.classNum); need(CLASS_NUMS.includes(u.classNum), 400, 'bad_class'); u.roll = Number(b.roll ?? u.roll) || undefined; } else { delete u.classNum; delete u.roll; }
  if (u.role === 'teacher') u.subjects = Array.isArray(b.subjects) ? b.subjects.filter((s) => SUBJECTS.includes(s)) : (u.subjects || []);
  if (u.role === 'parent') u.childIds = Array.isArray(b.childIds) ? b.childIds.filter((id) => userById(id)?.role === 'student') : (u.childIds || []);
  if ('active' in b) u.active = !!b.active;
}
app.post('/api/users', auth, adminOnly, (req, res) => {
  const password = String(req.body.password || '');
  const bad = passwordProblem(password, { phone: req.body.phone, name: req.body.name });
  need(!bad, 400, bad);
  const u = { id: newId('u'), createdAt: now(), active: true, passwordHash: hashPassword(password), mustChangePassword: true, color: ['#2f4fb5', '#e8590c', '#2b8a3e', '#c2255c', '#7048e8', '#0b7285'][D.users.length % 6] };
  need(req.body.phone, 400, 'invalid_phone');
  applyUserFields(u, { role: 'student', ...req.body });
  D.users.push(u);
  if (u.role === 'student') { const g = D.conversations.find((c) => c.id === `cv_class_${u.classNum}`); if (g) g.memberIds.push(u.id); }
  save();
  res.json(publicUser(u, req.user));
});
app.put('/api/users/:id/password', auth, adminOnly, (req, res) => {
  const u = userById(req.params.id); need(u, 404, 'not_found');
  const password = String(req.body.password || '') || tempPassword();
  const bad = passwordProblem(password, u);
  need(!bad, 400, bad);
  u.passwordHash = hashPassword(password);
  u.mustChangePassword = u.id !== req.user.id;
  D.sessions = D.sessions.filter((x) => x.userId !== u.id || u.id === req.user.id);
  failures.delete(u.phone);
  save();
  res.json({ ok: true, password });
});
app.get('/api/users/temp-password', auth, adminOnly, (req, res) => res.json({ password: tempPassword() }));
app.put('/api/users/:id', auth, adminOnly, (req, res) => {
  const u = userById(req.params.id); need(u, 404, 'not_found');
  need(!(u.id === req.user.id && req.body.active === false), 400, 'cannot_disable_self');
  applyUserFields(u, req.body);
  if (u.active === false) D.sessions = D.sessions.filter((s) => s.userId !== u.id);
  save();
  res.json(publicUser(u, req.user));
});

// ---------- files (private) ----------
const ALLOWED_EXT = /\.(pdf|png|jpe?g|gif|webp|docx?|xlsx?|pptx?|txt|csv|zip|mp3|m4a|mp4)$/i;
const upload = multer({
  storage: multer.diskStorage({ destination: UPLOADS, filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex')) }),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (ALLOWED_EXT.test(file.originalname) ? cb(null, true) : cb(new HttpError(400, 'file_type_not_allowed'))),
});
const fixName = (n) => { try { const u = Buffer.from(n, 'latin1').toString('utf8'); return u.includes('\uFFFD') ? n : u; } catch { return n; } };

app.post('/api/files', auth, upload.single('file'), (req, res) => {
  need(req.file, 400, 'no_file');
  const f = { id: newId('f'), name: fixName(req.file.originalname).slice(0, 150), mime: req.file.mimetype, size: req.file.size, stored: req.file.filename, ownerId: req.user.id, createdAt: now() };
  D.files.push(f); save();
  res.json(fileDto(f));
});
const fileDto = (f) => f && ({ id: f.id, name: f.name, mime: f.mime, size: f.size });
const filesDto = (ids = []) => ids.map((id) => fileDto(D.files.find((f) => f.id === id))).filter(Boolean);
const ownFiles = (u, ids) => (Array.isArray(ids) ? ids : []).filter((id) => D.files.some((f) => f.id === id && f.ownerId === u.id)).slice(0, 10);

function canAccessFile(u, f) {
  if (f.ownerId === u.id || isAdmin(u)) return true;
  if (D.messages.some((m) => m.fileId === f.id && D.conversations.find((c) => c.id === m.convId)?.memberIds.includes(u.id))) return true;
  if (D.assignments.some((a) => a.fileIds.includes(f.id) && canSeeClass(u, a.classNum))) return true;
  if (D.submissions.some((sb) => sb.fileIds.includes(f.id) && canSeeStudent(u, sb.studentId))) return true;
  if (D.notes.some((n) => n.fileIds.includes(f.id))) return true;
  return false;
}
app.get('/api/files/:id', authMedia, (req, res) => {
  const f = D.files.find((x) => x.id === req.params.id);
  need(f && canAccessFile(req.user, f), 404, 'not_found');
  const inline = /^(image\/(png|jpeg|gif|webp)|application\/pdf|audio\/|video\/mp4)/.test(f.mime) && !req.query.dl;
  res.setHeader('Content-Type', f.mime || 'application/octet-stream');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.sendFile(path.join(UPLOADS, f.stored));
});

// ---------- chat ----------
function canChat(a, b) {
  if (!a || !b || a.id === b.id || b.active === false) return false;
  if (isStaff(a) || isStaff(b)) return true;
  if (a.role === 'student' && b.role === 'student') return a.classNum === b.classNum;
  if (a.role === 'parent' && b.role === 'student') return (a.childIds || []).includes(b.id);
  if (b.role === 'parent' && a.role === 'student') return (b.childIds || []).includes(a.id);
  return false;
}
const convFor = (u, id) => { const c = D.conversations.find((x) => x.id === id); need(c && c.memberIds.includes(u.id), 404, 'not_found'); return c; };
function convDto(c, u) {
  const msgs = D.messages.filter((m) => m.convId === c.id);
  const last = msgs[msgs.length - 1];
  const lastRead = c.lastRead?.[u.id] || 0;
  const other = c.type === 'direct' ? userById(c.memberIds.find((id) => id !== u.id)) : null;
  return {
    id: c.id, type: c.type, name: c.type === 'direct' ? other?.name : c.name, other: other && publicUser(other, u), classNum: c.classNum,
    memberCount: c.memberIds.length, lastMessage: last && { text: last.text || (last.fileId ? 'File' : ''), senderName: userById(last.senderId)?.name, createdAt: last.createdAt },
    unread: msgs.filter((m) => m.createdAt > lastRead && m.senderId !== u.id).length, lastMessageAt: c.lastMessageAt,
  };
}
const msgDto = (m) => ({ ...m, sender: publicUser(userById(m.senderId)), file: fileDto(D.files.find((f) => f.id === m.fileId)) });

app.get('/api/conversations', auth, (req, res) => {
  res.json(D.conversations.filter((c) => c.memberIds.includes(req.user.id)).sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0)).map((c) => convDto(c, req.user)));
});
app.post('/api/conversations', auth, (req, res) => {
  const u = req.user;
  if (req.body.userId) {
    const other = userById(req.body.userId);
    need(canChat(u, other), 403, 'cannot_chat');
    let c = D.conversations.find((x) => x.type === 'direct' && x.memberIds.length === 2 && x.memberIds.includes(u.id) && x.memberIds.includes(other.id));
    if (!c) { c = { id: newId('cv'), type: 'direct', memberIds: [u.id, other.id], createdAt: now(), lastMessageAt: now(), lastRead: {} }; D.conversations.push(c); save(); }
    return res.json(convDto(c, u));
  }
  need(isStaff(u), 403, 'forbidden');
  const memberIds = [...new Set([u.id, ...(req.body.memberIds || []).filter((id) => userById(id))])];
  const c = { id: newId('cv'), type: 'group', name: str(req.body.name, 60) || 'Group', memberIds, createdAt: now(), lastMessageAt: now(), lastRead: {} };
  D.conversations.push(c); save();
  res.json(convDto(c, u));
});
app.get('/api/conversations/:id/messages', auth, (req, res) => {
  const c = convFor(req.user, req.params.id);
  const before = Number(req.query.before) || Infinity;
  const list = D.messages.filter((m) => m.convId === c.id && m.createdAt < before).slice(-100);
  res.json({ conversation: convDto(c, req.user), members: c.memberIds.map((id) => publicUser(userById(id))), messages: list.map(msgDto) });
});
app.post('/api/conversations/:id/messages', auth, (req, res) => {
  const u = req.user;
  const c = convFor(u, req.params.id);
  const text = str(req.body.text, 4000);
  const fileId = req.body.fileId && ownFiles(u, [req.body.fileId])[0];
  need(text || fileId, 400, 'empty');
  const m = { id: newId('m'), convId: c.id, senderId: u.id, text, fileId: fileId || null, createdAt: now() };
  D.messages.push(m);
  c.lastMessageAt = m.createdAt; c.lastRead ||= {}; c.lastRead[u.id] = m.createdAt;
  save();
  const dto = msgDto(m);
  io.to(c.memberIds.map((id) => `user:${id}`)).emit('chat:message', dto);
  const offline = c.memberIds.filter((id) => id !== u.id && !online.has(id));
  pushTo(offline, { title: c.type === 'direct' ? u.name : `${c.name} · ${u.name}`, body: text || '📎 Sent a file', url: `/app#/chat/${c.id}`, tag: c.id });
  res.json(dto);
});
app.post('/api/conversations/:id/read', auth, (req, res) => {
  const c = convFor(req.user, req.params.id);
  c.lastRead ||= {}; c.lastRead[req.user.id] = now(); save();
  res.json({ ok: true });
});

// ---------- announcements ----------
function inAudience(u, a) {
  if (isAdmin(u) || u.id === a.authorId) return true;
  if (a.roles?.length && !a.roles.includes(u.role)) return false;
  if (a.classNums?.length && u.role !== 'teacher' && !classNumsFor(u).some((c) => a.classNums.includes(c))) return false;
  return true;
}
const annDto = (a) => ({ ...a, author: publicUser(userById(a.authorId)) });
app.get('/api/announcements', auth, (req, res) => {
  res.json(D.announcements.filter((a) => inAudience(req.user, a)).sort((a, b) => b.createdAt - a.createdAt).map(annDto));
});
app.post('/api/announcements', auth, staffOnly, (req, res) => {
  const b = req.body;
  const a = {
    id: newId('n'), title: str(b.title, 140), body: str(b.body, 4000),
    roles: (b.roles || []).filter((r) => ['teacher', 'student', 'parent', 'manager'].includes(r)),
    classNums: (b.classNums || []).map(Number).filter((c) => CLASS_NUMS.includes(c)),
    important: !!b.important, public: isAdmin(req.user) && !!b.public, authorId: req.user.id, createdAt: now(),
  };
  need(a.title, 400, 'title_required');
  D.announcements.push(a); save();
  const ids = D.users.filter((u) => u.active !== false && u.id !== req.user.id && inAudience(u, a)).map((u) => u.id);
  io.to(ids.map((id) => `user:${id}`)).emit('announcement:new', annDto(a));
  if (a.important) pushTo(ids, { title: `📢 ${a.title}`, body: a.body.slice(0, 180), url: '/app#/notices', tag: a.id, important: true });
  res.json(annDto(a));
});
app.delete('/api/announcements/:id', auth, staffOnly, (req, res) => {
  const a = D.announcements.find((x) => x.id === req.params.id);
  need(a && (a.authorId === req.user.id || isAdmin(req.user)), 404, 'not_found');
  D.announcements = D.announcements.filter((x) => x !== a); save();
  res.json({ ok: true });
});

// ---------- push notifications ----------
async function pushTo(userIds, payload) {
  const subs = D.pushSubs.filter((s) => userIds.includes(s.userId));
  await Promise.all(subs.map((s) => webpush.sendNotification(s.sub, JSON.stringify(payload)).catch((err) => {
    if (err.statusCode === 404 || err.statusCode === 410) { D.pushSubs = D.pushSubs.filter((x) => x !== s); save(); }
  })));
}
app.post('/api/push/subscribe', auth, (req, res) => {
  const sub = req.body.subscription;
  need(sub?.endpoint && sub.keys?.p256dh && sub.keys?.auth, 400, 'bad_subscription');
  D.pushSubs = D.pushSubs.filter((s) => s.sub.endpoint !== sub.endpoint);
  D.pushSubs.push({ userId: req.user.id, sub, createdAt: now() }); save();
  res.json({ ok: true });
});
app.post('/api/push/unsubscribe', auth, (req, res) => {
  D.pushSubs = D.pushSubs.filter((s) => s.sub.endpoint !== req.body.endpoint); save();
  res.json({ ok: true });
});
app.post('/api/push/test', auth, async (req, res) => {
  await pushTo([req.user.id], { title: '🔔 Notifications are on', body: 'You will get important school notices here.', url: '/app#/notices' });
  res.json({ ok: true, devices: D.pushSubs.filter((s) => s.userId === req.user.id).length });
});

// ---------- homework & assignments ----------
function assignmentDto(a, u, full = false) {
  const subs = D.submissions.filter((s) => s.assignmentId === a.id);
  const out = { ...a, files: filesDto(a.fileIds), teacher: publicUser(userById(a.teacherId)), submissionCount: subs.length, classSize: studentsOf(a.classNum).length };
  if (u.role === 'student') out.mySubmission = subDto(subs.find((s) => s.studentId === u.id));
  if (u.role === 'parent') out.childSubmissions = subs.filter((s) => (u.childIds || []).includes(s.studentId)).map(subDto);
  if (full && isStaff(u)) out.submissions = subs.map(subDto);
  return out;
}
const subDto = (s) => s && ({ ...s, files: filesDto(s.fileIds), student: publicUser(userById(s.studentId)) });

app.get('/api/assignments', auth, (req, res) => {
  const list = D.assignments.filter((a) => canSeeClass(req.user, a.classNum)).sort((a, b) => a.dueAt - b.dueAt);
  res.json(list.map((a) => assignmentDto(a, req.user)));
});
app.get('/api/assignments/:id', auth, (req, res) => {
  const a = D.assignments.find((x) => x.id === req.params.id);
  need(a && canSeeClass(req.user, a.classNum), 404, 'not_found');
  res.json(assignmentDto(a, req.user, true));
});
app.post('/api/assignments', auth, staffOnly, (req, res) => {
  const b = req.body;
  const a = {
    id: newId('a'), type: b.type === 'assignment' ? 'assignment' : 'homework', title: str(b.title, 140), description: str(b.description, 5000),
    classNum: Number(b.classNum), subject: str(b.subject, 40), dueAt: Number(b.dueAt) || now() + 86400e3, fileIds: ownFiles(req.user, b.fileIds), teacherId: req.user.id, createdAt: now(),
  };
  need(a.title && CLASS_NUMS.includes(a.classNum), 400, 'invalid');
  D.assignments.push(a); save();
  const ids = studentsOf(a.classNum).map((s) => s.id);
  io.to(ids.map((id) => `user:${id}`)).emit('assignment:new', assignmentDto(a, req.user));
  pushTo(ids, { title: `📝 New ${a.type}: ${a.subject}`, body: a.title, url: `/app#/homework/${a.id}`, tag: a.id });
  res.json(assignmentDto(a, req.user));
});
app.delete('/api/assignments/:id', auth, staffOnly, (req, res) => {
  const a = D.assignments.find((x) => x.id === req.params.id);
  need(a && (a.teacherId === req.user.id || isAdmin(req.user)), 404, 'not_found');
  D.assignments = D.assignments.filter((x) => x !== a);
  D.submissions = D.submissions.filter((s) => s.assignmentId !== a.id); save();
  res.json({ ok: true });
});
app.post('/api/assignments/:id/submit', auth, (req, res) => {
  const u = req.user;
  need(u.role === 'student', 403, 'students_only');
  const a = D.assignments.find((x) => x.id === req.params.id);
  need(a && a.classNum === u.classNum, 404, 'not_found');
  let s = D.submissions.find((x) => x.assignmentId === a.id && x.studentId === u.id);
  need(!s || s.grade == null, 400, 'already_graded');
  const text = str(req.body.text, 5000); const fileIds = ownFiles(u, req.body.fileIds);
  need(text || fileIds.length, 400, 'empty');
  if (!s) { s = { id: newId('sb'), assignmentId: a.id, studentId: u.id, grade: null, feedback: '' }; D.submissions.push(s); }
  Object.assign(s, { text, fileIds, submittedAt: now(), late: now() > a.dueAt });
  save();
  io.to(`user:${a.teacherId}`).emit('submission:new', { assignmentId: a.id, student: u.name });
  res.json(subDto(s));
});
app.put('/api/submissions/:id/grade', auth, staffOnly, (req, res) => {
  const s = D.submissions.find((x) => x.id === req.params.id); need(s, 404, 'not_found');
  s.grade = str(req.body.grade, 20) || null; s.feedback = str(req.body.feedback, 2000); s.gradedAt = now(); s.gradedBy = req.user.id;
  save();
  const a = D.assignments.find((x) => x.id === s.assignmentId);
  pushTo([s.studentId], { title: '✅ Homework checked', body: `${a?.title}: ${s.grade || 'see feedback'}`, url: `/app#/homework/${s.assignmentId}` });
  io.to(`user:${s.studentId}`).emit('submission:graded', subDto(s));
  res.json(subDto(s));
});

// ---------- grades ----------
app.get('/api/grades', auth, (req, res) => {
  const u = req.user;
  if (req.query.studentId) {
    need(canSeeStudent(u, req.query.studentId), 403, 'forbidden');
    const st = userById(req.query.studentId);
    return res.json({ student: publicUser(st, u), grades: D.grades.filter((g) => g.studentId === st.id), exams: EXAMS, subjects: subjectsFor(st.classNum) });
  }
  need(isStaff(u), 403, 'forbidden');
  const classNum = Number(req.query.classNum);
  const students = studentsOf(classNum);
  const ids = new Set(students.map((s) => s.id));
  res.json({ students: students.map((s) => publicUser(s, u)), grades: D.grades.filter((g) => ids.has(g.studentId) && (!req.query.exam || g.exam === req.query.exam)), exams: EXAMS, subjects: subjectsFor(classNum) });
});
app.put('/api/grades', auth, staffOnly, (req, res) => {
  const exam = EXAMS.find((e) => e.id === req.body.exam); const subject = req.body.subject;
  need(exam && SUBJECTS.includes(subject), 400, 'invalid');
  for (const e of req.body.entries || []) {
    const st = userById(e.studentId); if (!st || st.role !== 'student') continue;
    const id = `g_${st.id}_${exam.id}_${subject}`;
    D.grades = D.grades.filter((g) => g.id !== id);
    if (e.marks === '' || e.marks == null) continue;
    const marks = Math.max(0, Math.min(exam.max, Number(e.marks)));
    if (Number.isFinite(marks)) D.grades.push({ id, studentId: st.id, subject, exam: exam.id, marks, maxMarks: exam.max, teacherId: req.user.id, updatedAt: now() });
  }
  save();
  res.json({ ok: true });
});

// ---------- attendance ----------
const RANK = { A: 0, L: 1, P: 2 };
function upsertAttendance(classNum, date, studentId, status, source, by) {
  const id = `at_${studentId}_${date}`;
  const ex = D.attendance.find((a) => a.id === id);
  if (ex && source === 'auto' && (ex.source === 'manual' || RANK[ex.status] >= RANK[status])) return;
  if (ex) Object.assign(ex, { status, source, markedBy: by, updatedAt: now() });
  else D.attendance.push({ id, classNum, date, studentId, status, source, markedBy: by, updatedAt: now() });
}
const summarize = (recs) => { const c = { P: 0, L: 0, A: 0 }; recs.forEach((r) => c[r.status]++); const total = c.P + c.L + c.A; return { ...c, total, pct: total ? Math.round(((c.P + c.L) / total) * 100) : null }; };

app.get('/api/attendance', auth, (req, res) => {
  const u = req.user;
  if (req.query.studentId) {
    need(canSeeStudent(u, req.query.studentId), 403, 'forbidden');
    let recs = D.attendance.filter((a) => a.studentId === req.query.studentId);
    if (req.query.month) recs = recs.filter((a) => a.date.startsWith(req.query.month));
    return res.json({ records: recs.sort((a, b) => a.date.localeCompare(b.date)), summary: summarize(recs) });
  }
  need(isStaff(u), 403, 'forbidden');
  const classNum = Number(req.query.classNum); const date = str(req.query.date, 10) || ymd(now());
  res.json({ students: studentsOf(classNum).map((s) => publicUser(s, u)), records: D.attendance.filter((a) => a.classNum === classNum && a.date === date) });
});
app.get('/api/attendance/summary', auth, staffOnly, (req, res) => {
  const classNum = Number(req.query.classNum); const month = str(req.query.month, 7);
  res.json(studentsOf(classNum).map((s) => ({ student: publicUser(s, req.user), ...summarize(D.attendance.filter((a) => a.studentId === s.id && (!month || a.date.startsWith(month)))) })));
});
app.put('/api/attendance', auth, staffOnly, (req, res) => {
  const classNum = Number(req.body.classNum); const date = str(req.body.date, 10);
  need(CLASS_NUMS.includes(classNum) && /^\d{4}-\d{2}-\d{2}$/.test(date), 400, 'invalid');
  for (const e of req.body.entries || []) {
    if (!RANK.hasOwnProperty(e.status)) continue;
    const st = userById(e.studentId); if (st?.classNum !== classNum) continue;
    upsertAttendance(classNum, date, st.id, e.status, 'manual', req.user.id);
  }
  save();
  res.json({ ok: true });
});

// ---------- online classes ----------
const rooms = new Map(); // classId -> Map(socketId -> peer)
function classDto(c, u) {
  const peers = [...(rooms.get(c.id)?.values() || [])];
  const out = { id: c.id, title: c.title, classNum: c.classNum, subject: c.subject, teacherId: c.teacherId, teacher: publicUser(userById(c.teacherId)), startAt: c.startAt, durationMin: c.durationMin, status: c.status, startedAt: c.startedAt, endedAt: c.endedAt, liveCount: peers.length };
  if (u?.role === 'student') out.myResult = c.results?.[u.id];
  return out;
}
const findClass = (id) => D.classes.find((c) => c.id === id);
const canHost = (u, c) => u.id === c.teacherId || isAdmin(u);

app.get('/api/classes', auth, (req, res) => {
  res.json(D.classes.filter((c) => canSeeClass(req.user, c.classNum)).sort((a, b) => a.startAt - b.startAt).map((c) => classDto(c, req.user)));
});
app.post('/api/classes', auth, staffOnly, (req, res) => {
  const b = req.body;
  const c = { id: newId('c'), title: str(b.title, 140), classNum: Number(b.classNum), subject: str(b.subject, 40), teacherId: isAdmin(req.user) && userById(b.teacherId)?.role === 'teacher' ? b.teacherId : req.user.id, startAt: Number(b.startAt) || now(), durationMin: Math.max(5, Math.min(240, Number(b.durationMin) || 40)), status: 'scheduled', participation: {}, results: {}, createdAt: now() };
  need(c.title && CLASS_NUMS.includes(c.classNum), 400, 'invalid');
  D.classes.push(c); save();
  res.json(classDto(c, req.user));
});
app.delete('/api/classes/:id', auth, staffOnly, (req, res) => {
  const c = findClass(req.params.id); need(c && canHost(req.user, c) && c.status !== 'live', 400, 'cannot_delete');
  D.classes = D.classes.filter((x) => x !== c); save();
  res.json({ ok: true });
});
function startClass(c) {
  if (c.status === 'live') return;
  c.status = 'live'; c.startedAt = now(); c.participation = {}; c.results = {};
  save();
  io.to(`classnum:${c.classNum}`).emit('class:live', classDto(c));
  pushTo(studentsOf(c.classNum).map((s) => s.id), { title: `🔴 Live class: ${c.subject}`, body: `${c.title} has started. Join now with camera on for attendance.`, url: `/app#/live/${c.id}`, tag: c.id, important: true });
  emitLive();
}
function settle(c, userId) {
  const p = c.participation[userId];
  if (!p?.lastBeatAt) return;
  p.seconds += Math.min((now() - p.lastBeatAt) / 1000, 30);
  p.lastBeatAt = null;
}
function endClass(c) {
  if (c.status !== 'live') return;
  for (const peer of rooms.get(c.id)?.values() || []) if (peer.role === 'student') settle(c, peer.userId);
  c.status = 'ended'; c.endedAt = now();
  const dur = Math.max(60, (c.endedAt - c.startedAt) / 1000);
  const date = ymd(c.startedAt);
  for (const st of studentsOf(c.classNum)) {
    const p = c.participation[st.id];
    let r = 'A';
    if (p && p.seconds > 0) {
      const ratio = p.seconds / dur;
      const presence = (p.detector ? p.faceSeconds : p.camSeconds) / p.seconds;
      const late = p.firstJoin - c.startedAt > 10 * 60e3;
      if (ratio >= 0.6 && presence >= 0.5) r = late ? 'L' : 'P';
      else if (ratio >= 0.25) r = 'L';
    }
    c.results[st.id] = r;
    upsertAttendance(c.classNum, date, st.id, r, 'auto', c.teacherId);
  }
  save();
  io.to(`room:${c.id}`).emit('class:ended', { id: c.id });
  for (const sid of rooms.get(c.id)?.keys() || []) io.sockets.sockets.get(sid)?.leave(`room:${c.id}`);
  rooms.delete(c.id);
  emitLive();
}
app.post('/api/classes/:id/start', auth, staffOnly, (req, res) => {
  const c = findClass(req.params.id); need(c && canHost(req.user, c), 404, 'not_found');
  need(c.status !== 'ended', 400, 'already_ended');
  startClass(c); res.json(classDto(c, req.user));
});
app.post('/api/classes/:id/end', auth, staffOnly, (req, res) => {
  const c = findClass(req.params.id); need(c && canHost(req.user, c), 404, 'not_found');
  endClass(c); res.json(classDto(c, req.user));
});
function classReport(c) {
  const dur = c.status === 'live' ? (now() - c.startedAt) / 1000 : c.endedAt ? (c.endedAt - c.startedAt) / 1000 : 0;
  return {
    class: classDto(c), durationSec: Math.round(dur),
    rows: studentsOf(c.classNum).map((st) => {
      const p = c.participation?.[st.id];
      return {
        student: publicUser(st), result: c.results?.[st.id] || (c.status === 'live' ? (p ? 'joined' : 'not_joined') : null),
        minutes: p ? Math.round(p.seconds / 6) / 10 : 0, firstJoin: p?.firstJoin || null,
        camPct: p?.seconds ? Math.round((p.camSeconds / p.seconds) * 100) : 0,
        facePct: p?.seconds && p.detector ? Math.round((p.faceSeconds / p.seconds) * 100) : null,
      };
    }),
  };
}
app.get('/api/classes/:id/report', auth, staffOnly, (req, res) => {
  const c = findClass(req.params.id); need(c, 404, 'not_found');
  res.json(classReport(c));
});

// ---------- NCERT library ----------
app.get('/api/library', auth, (req, res) => {
  const nums = req.user.role === 'student' ? [req.user.classNum] : classNumsFor(req.user);
  const out = {};
  for (const n of (isStaff(req.user) ? BOOK_CLASSES : nums)) {
    if (!CATALOG[n]) continue; // Nursery–UKG: no NCERT textbooks
    out[n] = CATALOG[n].map((b) => ({ ...b, noteCount: D.notes.filter((x) => x.bookCode === b.code).length }));
  }
  res.json({ classes: out, reading: D.stats.reading[req.user.id] || {} });
});
app.get('/api/library/:code', auth, (req, res) => {
  const b = findBook(req.params.code); need(b, 404, 'not_found');
  const notes = D.notes.filter((n) => n.bookCode === b.code).sort((x, y) => x.chapter - y.chapter || y.createdAt - x.createdAt)
    .map((n) => ({ ...n, files: filesDto(n.fileIds), author: publicUser(userById(n.authorId)) }));
  res.json({ book: b, notes });
});
app.post('/api/library/notes', auth, staffOnly, (req, res) => {
  const b = findBook(req.body.bookCode); need(b, 400, 'bad_book');
  const n = { id: newId('nt'), bookCode: b.code, chapter: Math.max(0, Math.min(b.chapters, Number(req.body.chapter) || 0)), title: str(req.body.title, 140), body: str(req.body.body, 20000), fileIds: ownFiles(req.user, req.body.fileIds), authorId: req.user.id, createdAt: now() };
  need(n.title, 400, 'title_required');
  D.notes.push(n); save();
  res.json(n);
});
app.delete('/api/library/notes/:id', auth, staffOnly, (req, res) => {
  const n = D.notes.find((x) => x.id === req.params.id); need(n && (n.authorId === req.user.id || isAdmin(req.user)), 404, 'not_found');
  D.notes = D.notes.filter((x) => x !== n); save();
  res.json({ ok: true });
});
const inflight = new Map();
async function ensureBook(file) {
  const local = path.join(BOOKS, file);
  if (fs.existsSync(local)) return local;
  if (!inflight.has(file)) {
    inflight.set(file, (async () => {
      const r = await fetch(`https://ncert.nic.in/textbook/pdf/${file}`, { headers: { 'User-Agent': 'Mozilla/5.0 (SchoolApp)' } });
      if (!r.ok || !(r.headers.get('content-type') || '').includes('pdf')) throw new HttpError(502, 'ncert_unavailable');
      fs.writeFileSync(`${local}.tmp`, Buffer.from(await r.arrayBuffer()));
      fs.renameSync(`${local}.tmp`, local);
      return local;
    })().catch((e) => {
      if (e instanceof HttpError) throw e;
      console.warn(`[ncert] ${file}: ${e.cause?.code || e.message}`);
      throw new HttpError(502, 'ncert_unavailable');
    }).finally(() => inflight.delete(file)));
  }
  return inflight.get(file);
}
app.get('/api/books/pdf/:file', authMedia, async (req, res) => {
  const parsed = parseBookFile(req.params.file); need(parsed, 404, 'not_found');
  const local = await ensureBook(parsed.file);
  res.setHeader('Cache-Control', 'private, max-age=604800');
  res.type('application/pdf').sendFile(local);
});
const lastReading = new Map();
app.post('/api/activity/reading', auth, (req, res) => {
  const b = findBook(req.body.bookCode); need(b, 400, 'bad_book');
  const secs = Math.max(0, Math.min(120, Number(req.body.seconds) || 0));
  const r = (D.stats.reading[req.user.id] ||= {});
  r[b.code] = (r[b.code] || 0) + secs;
  lastReading.set(req.user.id, { code: b.code, title: b.title, chapter: req.body.chapter, at: now() });
  save();
  res.json({ ok: true });
});

// ---------- dashboard & analytics ----------
function pctOfExam(grades, examId) {
  const g = grades.filter((x) => x.exam === examId);
  const max = g.reduce((s, x) => s + x.maxMarks, 0);
  return max ? Math.round((g.reduce((s, x) => s + x.marks, 0) / max) * 100) : null;
}
function latestExamPct(studentId) {
  const g = D.grades.filter((x) => x.studentId === studentId);
  for (const ex of [...EXAMS].reverse()) { const p = pctOfExam(g, ex.id); if (p != null) return { exam: ex, pct: p }; }
  return null;
}
function studentSnapshot(st, viewer) {
  const assignments = D.assignments.filter((a) => a.classNum === st.classNum);
  const done = new Set(D.submissions.filter((s) => s.studentId === st.id).map((s) => s.assignmentId));
  return {
    student: publicUser(st, viewer),
    attendance: summarize(D.attendance.filter((a) => a.studentId === st.id)),
    latest: latestExamPct(st.id),
    pending: assignments.filter((a) => !done.has(a.id) && a.dueAt > now() - 86400e3).map((a) => assignmentDto(a, st)),
    reading: D.stats.reading[st.id] || {},
  };
}
app.get('/api/dashboard', auth, (req, res) => {
  const u = req.user;
  const today = ymd(now());
  const visibleClasses = D.classes.filter((c) => canSeeClass(u, c.classNum));
  const out = {
    announcements: D.announcements.filter((a) => inAudience(u, a)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 3).map(annDto),
    live: visibleClasses.filter((c) => c.status === 'live').map((c) => classDto(c, u)),
    today: visibleClasses.filter((c) => ymd(c.startAt) === today && c.status !== 'live' && (u.role !== 'teacher' || c.teacherId === u.id)).sort((a, b) => a.startAt - b.startAt).map((c) => classDto(c, u)),
  };
  if (u.role === 'student') Object.assign(out, studentSnapshot(u, u));
  if (u.role === 'parent') out.children = (u.childIds || []).map((id) => userById(id)).filter(Boolean).map((st) => studentSnapshot(st, u));
  if (u.role === 'teacher') {
    const mine = D.assignments.filter((a) => a.teacherId === u.id).map((a) => a.id);
    out.toGrade = D.submissions.filter((s) => mine.includes(s.assignmentId) && s.grade == null).map((s) => ({ ...subDto(s), assignment: D.assignments.find((a) => a.id === s.assignmentId)?.title }));
    out.attendanceMarked = CLASS_NUMS.map((n) => ({ classNum: n, marked: D.attendance.some((a) => a.classNum === n && a.date === today) }));
  }
  if (isAdmin(u)) {
    const todays = D.attendance.filter((a) => a.date === today);
    out.counts = { students: D.users.filter((x) => x.role === 'student' && x.active !== false).length, teachers: D.users.filter((x) => x.role === 'teacher' && x.active !== false).length, parents: D.users.filter((x) => x.role === 'parent' && x.active !== false).length, online: online.size };
    out.attendanceToday = summarize(todays);
    out.attendanceMarked = CLASS_NUMS.map((n) => ({ classNum: n, marked: todays.some((a) => a.classNum === n) }));
  }
  res.json(out);
});

app.get('/api/analytics', auth, adminOnly, (req, res) => {
  const since = now() - 30 * 86400e3;
  const sessions = D.classes.filter((c) => c.startedAt && c.startedAt > since).sort((a, b) => b.startedAt - a.startedAt);
  const onlineList = [...online.keys()].map((id) => {
    const u = userById(id); if (!u) return null;
    const sock = [...(online.get(id) || [])].map((sid) => io.sockets.sockets.get(sid)).find((s) => s?.data.classId);
    const rd = lastReading.get(id);
    return { user: publicUser(u), where: sock ? { type: 'class', title: findClass(sock.data.classId)?.title } : rd && now() - rd.at < 90e3 ? { type: 'reading', title: rd.title, chapter: rd.chapter } : null };
  }).filter(Boolean);
  const students = D.users.filter((x) => x.role === 'student' && x.active !== false).map((st) => {
    const mine = sessions.filter((c) => c.classNum === st.classNum && c.status === 'ended');
    const parts = mine.map((c) => c.participation?.[st.id]).filter(Boolean);
    const secs = parts.reduce((s, p) => s + p.seconds, 0);
    return {
      student: publicUser(st), sessionsHeld: mine.length, sessionsAttended: mine.filter((c) => ['P', 'L'].includes(c.results?.[st.id])).length,
      minutes: Math.round(secs / 60), camPct: secs ? Math.round((parts.reduce((s, p) => s + p.camSeconds, 0) / secs) * 100) : null,
      readingMin: Math.round(Object.values(D.stats.reading[st.id] || {}).reduce((a, b) => a + b, 0) / 60),
      submissions: D.submissions.filter((s) => s.studentId === st.id).length,
      attendancePct: summarize(D.attendance.filter((a) => a.studentId === st.id)).pct,
    };
  });
  res.json({
    online: onlineList,
    live: D.classes.filter((c) => c.status === 'live').map((c) => ({ ...classReport(c), peers: [...(rooms.get(c.id)?.values() || [])] })),
    sessions: sessions.map((c) => { const r = Object.values(c.results || {}); return { ...classDto(c), present: r.filter((x) => x === 'P').length, late: r.filter((x) => x === 'L').length, absent: r.filter((x) => x === 'A').length, joined: Object.keys(c.participation || {}).length, total: studentsOf(c.classNum).length }; }),
    students,
  });
});

// ---------- errors ----------
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
app.use((err, req, res, next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'file_too_large' : err.message || 'server_error' });
});

// ---------- realtime ----------
const server = http.createServer(app);
const io = new Server({ maxHttpBufferSize: 1e6 });
io.attach(server);
const online = new Map(); // userId -> Set(socketId)
let liveTimer = null;
function emitLive() { if (!liveTimer) liveTimer = setTimeout(() => { liveTimer = null; io.to('admins').emit('live:update'); }, 800); }

io.use((socket, next) => {
  const u = userFromToken(socket.handshake.auth?.token);
  if (!u) return next(new Error('unauthorized'));
  socket.data.user = u; next();
});

io.on('connection', (socket) => {
  const u = socket.data.user;
  socket.join(`user:${u.id}`);
  if (u.role === 'student') socket.join(`classnum:${u.classNum}`);
  if (isAdmin(u)) socket.join('admins');
  if (!online.has(u.id)) online.set(u.id, new Set());
  online.get(u.id).add(socket.id);
  emitLive();

  socket.on('chat:typing', ({ convId } = {}) => {
    const c = D.conversations.find((x) => x.id === convId && x.memberIds.includes(u.id));
    if (c) socket.to(c.memberIds.filter((id) => id !== u.id).map((id) => `user:${id}`)).emit('chat:typing', { convId, name: u.name });
  });

  const leaveRoom = () => {
    const cid = socket.data.classId; if (!cid) return;
    const room = rooms.get(cid);
    room?.delete(socket.id);
    const c = findClass(cid);
    if (c && u.role === 'student' && ![...(room?.values() || [])].some((p) => p.userId === u.id)) settle(c, u.id);
    socket.leave(`room:${cid}`);
    socket.to(`room:${cid}`).emit('class:peer-left', { sid: socket.id });
    socket.data.classId = null;
    save(); emitLive();
  };

  socket.on('class:join', ({ classId } = {}, ack = () => {}) => {
    const c = findClass(classId);
    if (!c || !canSeeClass(u, c.classNum)) return ack({ error: 'not_allowed' });
    if (c.status === 'ended') return ack({ error: 'ended' });
    if (c.status !== 'live') { if (!canHost(u, c)) return ack({ error: 'not_live' }); startClass(c); }
    leaveRoom();
    if (!rooms.has(c.id)) rooms.set(c.id, new Map());
    const room = rooms.get(c.id);
    const peer = { sid: socket.id, userId: u.id, name: u.name, role: u.role, color: u.color, isHost: u.id === c.teacherId, camOn: false, micOn: false, hand: false, face: null, joinedAt: now() };
    const others = [...room.values()];
    room.set(socket.id, peer);
    socket.join(`room:${c.id}`);
    socket.data.classId = c.id;
    if (u.role === 'student') {
      const p = (c.participation[u.id] ||= { firstJoin: now(), seconds: 0, camSeconds: 0, faceSeconds: 0, detector: false });
      if (!p.lastBeatAt) p.lastBeatAt = now();
    }
    socket.to(`room:${c.id}`).emit('class:peer-joined', peer);
    ack({ ok: true, you: socket.id, peers: others, cls: classDto(c, u), iceServers: ICE_SERVERS, canHost: canHost(u, c) });
    save(); emitLive();
  });
  socket.on('class:leave', leaveRoom);

  socket.on('rtc:signal', ({ to, data } = {}) => {
    const cid = socket.data.classId;
    if (cid && rooms.get(cid)?.has(to)) io.to(to).emit('rtc:signal', { from: socket.id, data });
  });
  socket.on('class:state', (st = {}) => {
    const cid = socket.data.classId; const peer = cid && rooms.get(cid)?.get(socket.id); if (!peer) return;
    for (const k of ['camOn', 'micOn', 'hand', 'screen']) if (k in st) peer[k] = !!st[k];
    io.to(`room:${cid}`).emit('class:peer-update', { sid: socket.id, camOn: peer.camOn, micOn: peer.micOn, hand: peer.hand, screen: peer.screen });
    emitLive();
  });
  socket.on('class:beat', (b = {}) => {
    const cid = socket.data.classId; const c = cid && findClass(cid); const peer = cid && rooms.get(cid)?.get(socket.id);
    if (!c || !peer || c.status !== 'live') return;
    peer.camOn = !!b.camOn; peer.micOn = !!b.micOn; peer.face = b.face ?? null; peer.visible = b.visible !== false;
    if (u.role === 'student') {
      const p = c.participation[u.id];
      if (p) {
        const t = now(); const dt = p.lastBeatAt ? Math.min((t - p.lastBeatAt) / 1000, 30) : 0;
        p.lastBeatAt = t; p.seconds += dt;
        if (b.camOn && peer.visible) p.camSeconds += dt;
        if (b.face === true && peer.visible) p.faceSeconds += dt;
        if (b.face === true || b.face === false) p.detector = true;
      }
      save();
    }
    io.to(`room:${cid}`).emit('class:peer-update', { sid: socket.id, camOn: peer.camOn, micOn: peer.micOn, face: peer.face, visible: peer.visible });
    emitLive();
  });
  socket.on('class:chat', ({ text } = {}) => {
    const cid = socket.data.classId; const t = str(text, 1000);
    if (cid && t) io.to(`room:${cid}`).emit('class:chat', { name: u.name, userId: u.id, text: t, at: now() });
  });
  socket.on('class:end', () => {
    const c = socket.data.classId && findClass(socket.data.classId);
    if (c && canHost(u, c)) endClass(c);
  });

  socket.on('disconnect', () => {
    leaveRoom();
    const set = online.get(u.id); set?.delete(socket.id);
    if (set && !set.size) online.delete(u.id);
    emitLive();
  });
});

// ---------- start ----------
server.listen(PORT, () => {
  const lan = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`\n  🏫 ${D.settings.schoolName}, ${D.settings.place} — school app running`);
  console.log(`  Website:   http://localhost:${PORT}`);
  console.log(`  Portal:    http://localhost:${PORT}/app`);
  lan.forEach((ip) => console.log(`  On Wi-Fi:  http://${ip}:${PORT}`));
  console.log(`  Demo mode: ${DEMO ? 'ON (OTP shown on screen)' : 'off'}\n`);
});

// Optional HTTPS (needed for camera/mic on phones over Wi-Fi): put key.pem + cert.pem in data/certs/
const certDir = path.join(DATA, 'certs');
if (fs.existsSync(path.join(certDir, 'key.pem')) && fs.existsSync(path.join(certDir, 'cert.pem'))) {
  const secure = https.createServer({ key: fs.readFileSync(path.join(certDir, 'key.pem')), cert: fs.readFileSync(path.join(certDir, 'cert.pem')) }, app);
  io.attach(secure);
  secure.listen(HTTPS_PORT, () => console.log(`  HTTPS:     https://localhost:${HTTPS_PORT}`));
}
