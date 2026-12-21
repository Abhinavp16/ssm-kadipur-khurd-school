// Classes, subjects and official NCERT textbooks for Nursery – Class 8.
// Book list taken from ncert.nic.in/textbook.php (English + Hindi medium).
// Chapter PDFs live at https://ncert.nic.in/textbook/pdf/<code><NN>.pdf, front matter at <code>ps.pdf.

// Class codes: pre-primary classes use negative numbers so every class is a plain number (and never 0).
export const PRE_PRIMARY = { [-3]: 'Nursery', [-2]: 'LKG', [-1]: 'UKG' };
export const CLASS_NUMS = [-3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8];
export const classLabelEn = (n) => PRE_PRIMARY[n] || `Class ${n}`;

// Subjects taught at each stage (used for marks, report cards and timetables).
export const SUBJECTS = ['Hindi', 'English', 'Mathematics', 'EVS', 'Science', 'Social Science', 'Sanskrit', 'Arts'];
export function subjectsFor(n) {
  if (n <= 2) return ['Hindi', 'English', 'Mathematics', 'Arts'];
  if (n <= 5) return ['Hindi', 'English', 'Mathematics', 'EVS', 'Arts'];
  return ['Hindi', 'English', 'Mathematics', 'Science', 'Social Science', 'Sanskrit'];
}
export const SUBJECTS_BY_CLASS = Object.fromEntries(CLASS_NUMS.map((n) => [n, subjectsFor(n)]));

export const EXAMS = [
  { id: 'UT1', name: 'Unit Test 1', max: 25 },
  { id: 'HY', name: 'Half Yearly', max: 80 },
  { id: 'UT2', name: 'Unit Test 2', max: 25 },
  { id: 'AN', name: 'Annual', max: 80 },
];

// [code, title, subject, medium, chapters]  (NCERT has no textbooks for Nursery, LKG and UKG)
const RAW = {
  1: [
    ['aemr1', 'Mridang', 'English', 'en', 9],
    ['ahsr1', 'Sarangi (सारंगी)', 'Hindi', 'hi', 19],
    ['aejm1', 'Joyful Mathematics', 'Mathematics', 'en', 13],
    ['ahjm1', 'Joyful Mathematics (हिन्दी)', 'Mathematics', 'hi', 13],
  ],
  2: [
    ['bemr1', 'Mridang', 'English', 'en', 13],
    ['bhsr1', 'Sarangi (सारंगी)', 'Hindi', 'hi', 26],
    ['bejm1', 'Joyful Mathematics', 'Mathematics', 'en', 11],
    ['bhjm1', 'Joyful Mathematics (हिन्दी)', 'Mathematics', 'hi', 11],
  ],
  3: [
    ['cesa1', 'Santoor', 'English', 'en', 12],
    ['chve1', 'Veena (वीणा)', 'Hindi', 'hi', 18],
    ['cemm1', 'Maths Mela', 'Mathematics', 'en', 14],
    ['chmm1', 'Ganit Mela (गणित मेला)', 'Mathematics', 'hi', 14],
    ['ceev1', 'Our Wondrous World', 'EVS', 'en', 12],
    ['chev1', 'Hamara Adbhut Sansar (हमारा अद्भुत संसार)', 'EVS', 'hi', 12],
    ['cebu1', 'Bansuri I', 'Arts', 'en', 20],
    ['chbu1', 'Bansuri I (बाँसुरी)', 'Arts', 'hi', 20],
    ['ceky1', 'Khel Yoga', 'Physical Education', 'en', 7],
    ['chky1', 'Khel Yoga (खेल योग)', 'Physical Education', 'hi', 7],
  ],
  4: [
    ['desa1', 'Santoor', 'English', 'en', 12],
    ['dhve1', 'Veena (वीणा)', 'Hindi', 'hi', 13],
    ['demm1', 'Maths Mela', 'Mathematics', 'en', 14],
    ['dhmm1', 'Ganit Mela (गणित मेला)', 'Mathematics', 'hi', 14],
    ['deev1', 'Our Wondrous World', 'EVS', 'en', 10],
    ['dhev1', 'Hamara Adbhut Sansar (हमारा अद्भुत संसार)', 'EVS', 'hi', 10],
    ['debu1', 'Bansuri', 'Arts', 'en', 18],
    ['dhbu1', 'Bansuri (बाँसुरी)', 'Arts', 'hi', 18],
    ['deky1', 'Khel Yoga', 'Physical Education', 'en', 3],
    ['dhky1', 'Khel Yoga (खेल योग)', 'Physical Education', 'hi', 3],
  ],
  5: [
    ['eesa1', 'Santoor', 'English', 'en', 10],
    ['ehve1', 'Veena (वीणा)', 'Hindi', 'hi', 12],
    ['eemm1', 'Maths Mela', 'Mathematics', 'en', 15],
    ['ehmm1', 'Ganit Mela (गणित मेला)', 'Mathematics', 'hi', 15],
    ['eeev1', 'Our Wondrous World', 'EVS', 'en', 10],
    ['ehev1', 'Hamara Adbhut Sansar (हमारा अद्भुत संसार)', 'EVS', 'hi', 10],
    ['eebu1', 'Bansuri', 'Arts', 'en', 19],
    ['ehbu1', 'Bansuri (बाँसुरी)', 'Arts', 'hi', 19],
    ['eeky1', 'Khel Yoga', 'Physical Education', 'en', 3],
  ],
  6: [
    ['fecu1', 'Curiosity', 'Science', 'en', 12],
    ['fhcu1', 'Jigyasa (जिज्ञासा)', 'Science', 'hi', 12],
    ['fegp1', 'Ganita Prakash', 'Mathematics', 'en', 10],
    ['fhgp1', 'Ganita Prakash (गणित प्रकाश)', 'Mathematics', 'hi', 10],
    ['fees1', 'Exploring Society: India and Beyond', 'Social Science', 'en', 14],
    ['fhes1', 'Samaj ka Adhyayan: Bharat aur Uske Aage (समाज का अध्ययन)', 'Social Science', 'hi', 14],
    ['fepr1', 'Poorvi', 'English', 'en', 5],
    ['fhml1', 'Malhar (मल्हार)', 'Hindi', 'hi', 13],
    ['fsde1', 'Deepakam (दीपकम्)', 'Sanskrit', 'hi', 16],
    ['fekr1', 'Kriti-I', 'Arts', 'en', 22],
    ['fhkr1', 'Kriti-I (कृति)', 'Arts', 'hi', 22],
    ['feky1', 'Khel Yatra', 'Physical Education', 'en', 5],
    ['fhky1', 'Khel Yatra (खेल यात्रा)', 'Physical Education', 'hi', 5],
    ['fekb1', 'Kaushal Bodh', 'Vocational Education', 'en', 6],
    ['fhkb1', 'Kaushal Bodh (कौशल बोध)', 'Vocational Education', 'hi', 6],
  ],
  7: [
    ['gecu1', 'Curiosity', 'Science', 'en', 12],
    ['ghcu1', 'Jigyasa (जिज्ञासा)', 'Science', 'hi', 12],
    ['gegp1', 'Ganita Prakash Part I', 'Mathematics', 'en', 8],
    ['gegp2', 'Ganita Prakash Part II', 'Mathematics', 'en', 7],
    ['ghgp1', 'Ganita Prakash Bhag 1 (गणित प्रकाश)', 'Mathematics', 'hi', 8],
    ['ghgp2', 'Ganita Prakash Bhag 2 (गणित प्रकाश)', 'Mathematics', 'hi', 7],
    ['gees1', 'Exploring Society: India and Beyond Part I', 'Social Science', 'en', 12],
    ['gees2', 'Exploring Society: India and Beyond Part II', 'Social Science', 'en', 8],
    ['ghes1', 'Samaj ka Adhyayan Bhag 1 (समाज का अध्ययन)', 'Social Science', 'hi', 12],
    ['ghes2', 'Samaj ka Adhyayan Bhag 2 (समाज का अध्ययन)', 'Social Science', 'hi', 8],
    ['gepr1', 'Poorvi', 'English', 'en', 5],
    ['ghml1', 'Malhar (मल्हार)', 'Hindi', 'hi', 10],
    ['gsde1', 'Deepakam (दीपकम्)', 'Sanskrit', 'hi', 15],
    ['gekr1', 'Kriti', 'Arts', 'en', 20],
    ['ghkr1', 'Kriti (कृति)', 'Arts', 'hi', 20],
    ['geky1', 'Khel Yatra', 'Physical Education', 'en', 6],
    ['ghky1', 'Khel Yatra (खेल यात्रा)', 'Physical Education', 'hi', 6],
    ['gekb1', 'Kaushal Bodh', 'Vocational Education', 'en', 7],
    ['ghkb1', 'Kaushal Bodh (कौशल बोध)', 'Vocational Education', 'hi', 7],
  ],
  8: [
    ['hecu1', 'Curiosity', 'Science', 'en', 13],
    ['hhcu1', 'Jigyasa (जिज्ञासा)', 'Science', 'hi', 13],
    ['hegp1', 'Ganita Prakash Part I', 'Mathematics', 'en', 7],
    ['hegp2', 'Ganita Prakash Part II', 'Mathematics', 'en', 7],
    ['hhgp1', 'Ganita Prakash Bhag 1 (गणित प्रकाश)', 'Mathematics', 'hi', 7],
    ['hhgp2', 'Ganita Prakash Bhag 2 (गणित प्रकाश)', 'Mathematics', 'hi', 7],
    ['hees1', 'Exploring Society: India and Beyond Part I', 'Social Science', 'en', 7],
    ['hees2', 'Exploring Society: India and Beyond Part II', 'Social Science', 'en', 8],
    ['hhes1', 'Samaj ka Adhyayan Bhag 1 (समाज का अध्ययन)', 'Social Science', 'hi', 7],
    ['hepr1', 'Poorvi', 'English', 'en', 5],
    ['hhml1', 'Malhar (मल्हार)', 'Hindi', 'hi', 10],
    ['hsde1', 'Deepakam (दीपकम्)', 'Sanskrit', 'hi', 16],
    ['hekr1', 'Kriti', 'Arts', 'en', 19],
    ['hhkr1', 'Kriti (कृति)', 'Arts', 'hi', 19],
    ['heky1', 'Khel Yatra', 'Physical Education', 'en', 6],
    ['hhky1', 'Khel Yatra (खेल यात्रा)', 'Physical Education', 'hi', 6],
    ['hekb1', 'Kaushal Bodh', 'Vocational Education', 'en', 7],
    ['hhkb1', 'Kaushal Bodh (कौशल बोध)', 'Vocational Education', 'hi', 7],
  ],
};

export const CATALOG = Object.fromEntries(
  Object.entries(RAW).map(([cls, books]) => [cls, books.map(([code, title, subject, medium, chapters]) => (
    { code, title, subject, medium, chapters, classNum: Number(cls) }
  ))])
);
export const BOOK_CLASSES = Object.keys(RAW).map(Number); // classes that have NCERT textbooks (1–8)

const BY_CODE = new Map(Object.values(CATALOG).flat().map((b) => [b.code, b]));
export const findBook = (code) => BY_CODE.get(code);

// Validates "<code>ps.pdf" or "<code><NN>.pdf" against the catalog, so the proxy can only fetch real NCERT books.
export function parseBookFile(file) {
  const m = /^([a-z]{4}\d)(ps|\d{2})\.pdf$/.exec(file || '');
  if (!m) return null;
  const book = findBook(m[1]);
  if (!book) return null;
  if (m[2] !== 'ps') {
    const n = Number(m[2]);
    if (n < 1 || n > book.chapters) return null;
  }
  return { book, file };
}
