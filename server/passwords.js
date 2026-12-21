// Password hashing with scrypt (built into Node). Only the salted hash is stored.
import crypto from 'node:crypto';

export const DEMO_PASSWORD = 'school123'; // shared password for the demo accounts only
export const MIN_PASSWORD = 6;

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pw), salt, 32);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function checkPassword(pw, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [kind, saltHex, hashHex] = stored.split('$');
  if (kind !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(String(pw ?? ''), Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

// A readable temporary password for the school office to hand out, e.g. "lotus-4827".
const WORDS = ['lotus', 'mango', 'tiger', 'river', 'peacock', 'banyan', 'kite', 'lamp', 'neem', 'sitar', 'moon', 'sun'];
export function tempPassword() {
  return `${WORDS[crypto.randomInt(WORDS.length)]}-${crypto.randomInt(1000, 10000)}`;
}
