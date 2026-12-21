// Password hashing with scrypt (built into Node). Only the salted hash is stored.
import crypto from 'node:crypto';

export const DEMO_PASSWORD = 'school123'; // shared password for the demo accounts only
export const MIN_PASSWORD = 8;

// Password rules: 8–128 characters with at least one letter and one number; not a common password;
// not containing the person's mobile number or first name. Returns an error code, or null if the password is fine.
const COMMON = new Set(['password', 'password1', 'password12', 'password123', 'passw0rd', '12345678', '123456789', '1234567890',
  'qwerty123', 'qwerty12', 'abcd1234', 'abc12345', 'admin123', 'welcome1', 'welcome123', 'india123', 'iloveyou1', 'letmein1', '11111111', '00000000']);
export function passwordProblem(pw, { phone, name } = {}) {
  const p = String(pw ?? '');
  if (p.length < MIN_PASSWORD || p.length > 128 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'weak_password';
  const low = p.toLowerCase();
  if (COMMON.has(low)) return 'common_password';
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length === 10 && low.includes(digits)) return 'password_has_phone';
  const first = String(name || '').trim().split(/\s+/)[0].toLowerCase();
  if (first.length >= 4 && low.includes(first)) return 'password_has_name';
  return null;
}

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

export const DUMMY_HASH = hashPassword('placeholder-not-a-real-password-1');
