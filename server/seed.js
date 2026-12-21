// Demo data for Nursery – Class 8 so every screen has something to show. All names are fictional sample
// data — the principal can replace them from the People screen.
import { EXAMS, CLASS_NUMS, subjectsFor, classLabelEn } from './catalog.js';
import { hashPassword, DEMO_PASSWORD } from './passwords.js';

let s = 42;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

const STUDENTS = {
  [-3]: ['Aadhya Sharma', 'Vihaan Yadav', 'Pari Mishra', 'Atharv Gupta'],
  [-2]: ['Ira Singh', 'Rudra Verma', 'Kiara Pandey', 'Laksh Tiwari'],
  [-1]: ['Siya Maurya', 'Advik Shukla', 'Myra Chauhan', 'Ayansh Srivastava'],
  1: ['Avni Patel', 'Dhruv Dubey', 'Prisha Tripathi', 'Arnav Rai'],
  2: ['Anvi Jaiswal', 'Kian Dwivedi', 'Trisha Kushwaha', 'Parth Pathak'],
  3: ['Navya Upadhyay', 'Ishaan Agrahari', 'Riya Saxena', 'Om Nishad'],
  4: ['Tara Sharma', 'Yuvraj Yadav', 'Mahi Mishra', 'Ayush Gupta'],
  5: ['Jiya Singh', 'Kartik Verma', 'Shreya Pandey', 'Harsh Tiwari'],
  6: ['Aarav Sharma', 'Diya Yadav', 'Kabir Mishra', 'Saanvi Gupta'],
  7: ['Ishita Verma', 'Arjun Pandey', 'Kavya Tiwari', 'Reyansh Maurya'],
  8: ['Ananya Pathak', 'Aditya Chauhan', 'Krishna Patel', 'Sneha Kushwaha'],
};
const PARENT_FIRST = ['Rajesh', 'Sunita', 'Manoj', 'Rekha', 'Anil', 'Geeta', 'Vinod', 'Asha', 'Sanjay', 'Kiran', 'Mahesh', 'Pooja'];
const COLORS = ['#2f4fb5', '#e8590c', '#2b8a3e', '#c2255c', '#7048e8', '#0b7285', '#e67700', '#5f3dc4'];

const pad = (n) => String(n).padStart(2, '0');
// Demo mobile numbers: 910000 + class code + roll. Class code: 01–08 for Class 1–8, 91/92/93 for Nursery/LKG/UKG.
export const classCode = (n) => (n > 0 ? pad(n) : { [-3]: '91', [-2]: '92', [-1]: '93' }[n]);
const emailTag = (n) => (n > 0 ? String(n) : { [-3]: 'nur', [-2]: 'lkg', [-1]: 'ukg' }[n]);
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (dayOffset, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(h, m, 0, 0); return d.getTime(); };

export function seed() {
  const now = Date.now();
  const users = [];
  const demoHash = hashPassword(DEMO_PASSWORD); // demo only: every sample account shares one password
  const add = (u) => { users.push({ active: true, createdAt: now, color: COLORS[users.length % COLORS.length], email: '', passwordHash: demoHash, mustChangePassword: false, ...u }); return u; };

  add({ id: 'u_principal', name: 'Pradhanacharya Ji', role: 'principal', phone: '9000000001', email: 'principal@ssm.example' });
  add({ id: 'u_manager', name: 'Vyavasthapak Ji', role: 'manager', phone: '9000000002', email: 'manager@ssm.example' });
  const T = {
    sci: add({ id: 'u_t_sci', name: 'Meena Srivastava', role: 'teacher', phone: '9000000011', email: 'science@ssm.example', subjects: ['Science', 'EVS'] }),
    math: add({ id: 'u_t_math', name: 'Rajendra Yadav', role: 'teacher', phone: '9000000012', email: 'maths@ssm.example', subjects: ['Mathematics'] }),
    hin: add({ id: 'u_t_hin', name: 'Kamla Mishra', role: 'teacher', phone: '9000000013', email: 'hindi@ssm.example', subjects: ['Hindi', 'Sanskrit'] }),
    eng: add({ id: 'u_t_eng', name: 'Suresh Gupta', role: 'teacher', phone: '9000000014', email: 'english@ssm.example', subjects: ['English', 'Social Science'] }),
    pre: add({ id: 'u_t_pre', name: 'Sarita Pandey', role: 'teacher', phone: '9000000015', email: 'preprimary@ssm.example', subjects: ['Hindi', 'English', 'Mathematics', 'Arts'] }),
  };

  const students = [];
  const parentOf = {};
  let pi = 0;
  for (const c of CLASS_NUMS) {
    STUDENTS[c].forEach((name, i) => {
      const tag = c > 0 ? String(c) : emailTag(c);
      const sid = `u_s_${tag}_${i + 1}`;
      const st = add({ id: sid, name, role: 'student', classNum: c, roll: i + 1, phone: `910000${classCode(c)}${pad(i + 1)}`, email: `${name.split(' ')[0].toLowerCase()}.${emailTag(c)}@ssm.example`, ability: 0.55 + rnd() * 0.4 });
      students.push(st);
      const surname = name.split(' ').slice(-1)[0];
      parentOf[sid] = add({ id: `u_p_${tag}_${i + 1}`, name: `${PARENT_FIRST[pi++ % PARENT_FIRST.length]} ${surname}`, role: 'parent', phone: `920000${classCode(c)}${pad(i + 1)}`, childIds: [sid] }).id;
    });
  }

  // Marks: three exams done so far, in the subjects of each child's stage
  const grades = [];
  for (const st of students) {
    for (const ex of EXAMS.slice(0, 3)) {
      for (const sub of subjectsFor(st.classNum)) {
        const pct = Math.min(1, Math.max(0.3, st.ability + (rnd() - 0.5) * 0.25));
        grades.push({ id: `g_${st.id}_${ex.id}_${sub}`, studentId: st.id, subject: sub, exam: ex.id, marks: Math.round(pct * ex.max), maxMarks: ex.max, teacherId: T.sci.id, updatedAt: now });
      }
    }
  }
  for (const st of students) delete st.ability;

  // Attendance: last 12 school days (Mon–Sat)
  const attendance = [];
  let day = 0, count = 0;
  while (count < 12) {
    day -= 1;
    const d = new Date(); d.setDate(d.getDate() + day);
    if (d.getDay() === 0) continue;
    count++;
    for (const st of students) {
      const r = rnd();
      attendance.push({ id: `at_${st.id}_${ymd(d)}`, classNum: st.classNum, date: ymd(d), studentId: st.id, status: r < 0.86 ? 'P' : r < 0.92 ? 'L' : 'A', source: 'manual', markedBy: T.pre.id, updatedAt: now });
    }
  }

  // Online classes: today's timetable + two finished ones with participation data
  const classes = [
    { id: 'c_7', title: 'Our Wondrous World — Chapter 1', classNum: 3, subject: 'EVS', teacherId: T.sci.id, startAt: at(0, 9, 30), durationMin: 35 },
    { id: 'c_1', title: 'Curiosity — Chapter 1 discussion', classNum: 8, subject: 'Science', teacherId: T.sci.id, startAt: at(0, 10), durationMin: 40 },
    { id: 'c_2', title: 'Patterns in Mathematics', classNum: 6, subject: 'Mathematics', teacherId: T.math.id, startAt: at(0, 11), durationMin: 40 },
    { id: 'c_3', title: 'Malhar — Kavita path', classNum: 8, subject: 'Hindi', teacherId: T.hin.id, startAt: at(0, 12), durationMin: 40 },
    { id: 'c_4', title: 'Rhymes and action songs', classNum: -1, subject: 'English', teacherId: T.pre.id, startAt: at(1, 10), durationMin: 25 },
    { id: 'c_5', title: 'Number play — revision', classNum: 7, subject: 'Mathematics', teacherId: T.math.id, startAt: at(-1, 10), durationMin: 40 },
    { id: 'c_6', title: 'The Wonderful World of Science', classNum: 6, subject: 'Science', teacherId: T.sci.id, startAt: at(-1, 11), durationMin: 40 },
  ].map((c) => ({ status: 'scheduled', participation: {}, results: {}, createdAt: now, ...c }));
  for (const c of classes.filter((x) => x.startAt < at(0, 0))) {
    c.status = 'ended'; c.startedAt = c.startAt; c.endedAt = c.startAt + c.durationMin * 60000;
    for (const st of students.filter((x) => x.classNum === c.classNum)) {
      const r = rnd();
      if (r < 0.12) { c.results[st.id] = 'A'; continue; }
      const secs = Math.round(c.durationMin * 60 * (r < 0.25 ? 0.45 : 0.85 + rnd() * 0.15));
      const late = r < 0.25;
      c.participation[st.id] = { firstJoin: c.startAt + (late ? 14 : 1) * 60000, seconds: secs, camSeconds: Math.round(secs * (0.7 + rnd() * 0.3)), faceSeconds: Math.round(secs * (0.6 + rnd() * 0.35)), detector: true };
      c.results[st.id] = late ? 'L' : 'P';
    }
  }

  const assignments = [
    { id: 'a_1', type: 'homework', title: 'My science activity at home', description: 'Do one simple activity from Chapter 1 of Curiosity at home with an adult\'s help. Write what you did, what you observed and what you learnt (half a page).', classNum: 8, subject: 'Science', dueAt: at(2, 20), fileIds: [], teacherId: T.sci.id, createdAt: now - 3600e3 },
    { id: 'a_2', type: 'assignment', title: 'Number patterns around my home', description: 'Find 5 number patterns around your home (stairs, tiles, calendar…). Draw them and write the next 3 numbers of each pattern.', classNum: 6, subject: 'Mathematics', dueAt: at(3, 20), fileIds: [], teacherId: T.math.id, createdAt: now - 7200e3 },
    { id: 'a_3', type: 'homework', title: 'कविता का सारांश लिखिए', description: 'मल्हार की पहली कविता का सारांश अपने शब्दों में 100 शब्दों में लिखिए।', classNum: 8, subject: 'Hindi', dueAt: at(1, 20), fileIds: [], teacherId: T.hin.id, createdAt: now - 5400e3 },
    { id: 'a_4', type: 'homework', title: 'Draw and colour my family', description: 'Draw your family and colour it. Parents, please help your child write each person\'s name, then upload a photo of the drawing.', classNum: -1, subject: 'Arts', dueAt: at(2, 20), fileIds: [], teacherId: T.pre.id, createdAt: now - 4000e3 },
    { id: 'a_5', type: 'homework', title: 'Plants around my house', description: 'Look at three plants near your house. Draw each one and write one thing you noticed about its leaves.', classNum: 3, subject: 'EVS', dueAt: at(2, 20), fileIds: [], teacherId: T.sci.id, createdAt: now - 3000e3 },
  ];
  const submissions = [
    { id: 'sb_1', assignmentId: 'a_1', studentId: 'u_s_8_1', text: 'I mixed baking soda and lemon juice with my mother. It made bubbles and fizzed. A new gas was formed.', fileIds: [], submittedAt: now - 1800e3, grade: null, feedback: '' },
  ];

  // Only n_1 is public: sample notices (like the PTM below) stay inside the app and never appear on the public website.
  const announcements = [
    { id: 'n_1', title: 'Welcome to our new school app', body: 'Students, parents and teachers can now join online classes, read NCERT books, submit homework and check results from one app. Log in with your registered mobile number and password.', roles: [], classNums: [], important: false, public: true, authorId: 'u_principal', createdAt: now - 86400e3 * 2 },
    { id: 'n_2', title: 'Unit Test 2 marks are published', body: 'Parents can view subject-wise marks on the Grades dashboard. Please contact the class teacher for any queries.', roles: ['student', 'parent'], classNums: [], important: true, public: false, authorId: 'u_principal', createdAt: now - 86400e3 },
    { id: 'n_3', title: 'Parent–Teacher Meeting on Saturday', body: 'A parent–teacher meeting will be held on Saturday from 10:00 AM to 1:00 PM in the school hall.', roles: [], classNums: [], important: false, public: false, authorId: 'u_manager', createdAt: now - 3600e3 * 5 },
  ];

  const notes = [
    { id: 'nt_1', bookCode: 'aemr1', chapter: 0, title: 'For parents — reading Mridang with your child', authorId: T.pre.id, fileIds: [], createdAt: now - 86400e3,
      body: '• Read aloud together for about 10 minutes every day.\n• Point to the pictures and ask “What do you see?” before reading the words.\n• Say the rhymes with actions and let your child repeat them.\n• Let your child turn the pages and find letters they know.\n• Praise effort, not just correct answers.' },
    { id: 'nt_2', bookCode: 'fegp1', chapter: 1, title: 'Patterns in Mathematics — quick revision', authorId: T.math.id, fileIds: [], createdAt: now - 86400e3,
      body: '• Mathematics is the search for patterns and the explanation of why they occur.\n• Important number sequences: counting numbers 1, 2, 3…; odd numbers 1, 3, 5…; even numbers 2, 4, 6…; triangular numbers 1, 3, 6, 10…; square numbers 1, 4, 9, 16…; cube numbers 1, 8, 27, 64…; powers of 2: 1, 2, 4, 8, 16…\n• Draw dots to "see" a sequence — triangular numbers make triangles, squares make squares.\n• Adding odd numbers from 1 always gives a square number: 1 + 3 + 5 = 9.\n• Practice: write the next three terms of each sequence and explain the rule.' },
    { id: 'nt_3', bookCode: 'fecu1', chapter: 1, title: 'The Wonderful World of Science — summary', authorId: T.sci.id, fileIds: [], createdAt: now - 86400e3,
      body: '• Science is a way of thinking, observing and asking questions about the world around us.\n• Curiosity is where science begins — ask "why?" and "how?".\n• Scientific method: observe → ask a question → guess an answer (hypothesis) → test it with an experiment → conclude.\n• Science is everywhere — in the kitchen, the garden, the sky and our own bodies.' },
  ];

  // Chat: one group per class (pre-primary groups include parents), a staff room, and a sample direct chat
  const staffIds = ['u_principal', 'u_manager', ...Object.values(T).map((t) => t.id)];
  const conversations = [
    { id: 'cv_staff', type: 'group', name: 'Staff Room', memberIds: staffIds, createdAt: now, lastMessageAt: now - 600e3, lastRead: {} },
    ...CLASS_NUMS.map((c) => {
      const kids = students.filter((x) => x.classNum === c).map((x) => x.id);
      const members = c < 1 ? [...staffIds, ...kids.map((id) => parentOf[id])] : [...staffIds, ...kids];
      return { id: `cv_class_${c}`, type: 'group', name: `${classLabelEn(c)} Group`, classNum: c, memberIds: members, createdAt: now, lastMessageAt: now - 1200e3, lastRead: {} };
    }),
    { id: 'cv_dm_1', type: 'direct', memberIds: ['u_s_6_1', T.sci.id], createdAt: now, lastMessageAt: now - 900e3, lastRead: {} },
  ];
  const messages = [
    { id: 'm_1', convId: 'cv_staff', senderId: 'u_principal', text: 'Namaste everyone. Please mark attendance before 10 AM and upload this week\'s homework in the app.', createdAt: now - 600e3 },
    { id: 'm_2', convId: 'cv_class_8', senderId: T.sci.id, text: 'Class 8: today\'s online class is on Curiosity Chapter 1. Keep your camera on for attendance.', createdAt: now - 1200e3 },
    { id: 'm_3', convId: 'cv_class_6', senderId: T.math.id, text: 'Class 6: look for number patterns at home for the new assignment!', createdAt: now - 1300e3 },
    { id: 'm_6', convId: 'cv_class_-1', senderId: T.pre.id, text: 'Namaste parents. Tomorrow we will learn rhymes with actions in the online class at 10 AM. Please sit with your child.', createdAt: now - 1100e3 },
    { id: 'm_4', convId: 'cv_dm_1', senderId: 'u_s_6_1', text: 'Namaste Ma\'am, which chapter should I read for tomorrow?', createdAt: now - 1000e3 },
    { id: 'm_5', convId: 'cv_dm_1', senderId: T.sci.id, text: 'Chapter 1 of Curiosity, Aarav. I have added notes in the Library too.', createdAt: now - 900e3 },
  ];

  return {
    settings: {
      schoolName: 'Saraswati Shishu Mandir',
      place: 'Kadipur Khurd',
      motto: 'Swayameva Mrugendrata',
      mottoHi: 'स्वयमेव मृगेन्द्रता',
      about: 'Saraswati Shishu Mandir, Kadipur Khurd nurtures children from Nursery to Class 8 with strong values, discipline and modern learning. Our motto, “Swayameva Mrugendrata”, reminds every child that true strength comes from one\'s own effort.',
      address: 'Kadipur Khurd, District Sultanpur, Uttar Pradesh',
      phone: '+91 96211 05708',
      email: 'ssmkadipurkhurd@gmail.com',
      demoMode: true,
    },
    users, sessions: [], classes, conversations, messages, files: [], assignments, submissions,
    grades, attendance, announcements, notes, pushSubs: [],
    stats: { reading: { u_s_8_1: { hecu1: 3400, hegp1: 1500 }, u_s_6_1: { fecu1: 2100, fegp1: 900 }, u_s_6_2: { fecu1: 600 }, u_s_3_1: { ceev1: 700 } } },
  };
}
