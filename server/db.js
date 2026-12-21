// Tiny JSON-file database. Good for a single-school prototype; swap for PostgreSQL in production.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const COLLECTIONS = [
  'users', 'sessions', 'classes', 'conversations', 'messages', 'files',
  'assignments', 'submissions', 'grades', 'attendance', 'announcements',
  'notes', 'pushSubs',
];

export function newId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function createDb(file, seedFn, { reset = false } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let data;
  if (!reset && fs.existsSync(file)) {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } else {
    data = seedFn();
  }
  for (const c of COLLECTIONS) data[c] ||= [];
  data.settings ||= {};
  data.stats ||= { reading: {} };

  let timer = null;
  const writeNow = () => {
    timer = null;
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, file);
  };
  const save = () => { if (!timer) timer = setTimeout(writeNow, 150); };
  writeNow();

  // Save pending changes when the server is stopped (Ctrl-C locally, SIGTERM on hosting platforms).
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { if (timer) { clearTimeout(timer); writeNow(); } process.exit(0); });

  return { data, save, flush: writeNow };
}
