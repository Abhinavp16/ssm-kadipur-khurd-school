# Saraswati Shishu Mandir, Kadipur Khurd — School Website & Learning App

**Motto:** *Swayameva Mrugendrata* — "the lion becomes king by its own strength".

## 1. What we are building

One web app that works as both:

1. **A public school website** — home page with logo and motto, about, academics (Nursery – Class 8), facilities, public notices, and contact details (the principal can edit these).
2. **A private learning portal** (after login) — online classes, chat, homework, grades, attendance, notices and NCERT books.

It is a **PWA (Progressive Web App)**: it opens in any browser, and on Android or iPhone students can tap **Install** to put it on the home screen like a normal app. It also works offline.

## 2. Who uses it (roles)

| Role | What they can do |
|---|---|
| **Principal / App host** | Everything, plus **live analytics**: who is online, who is in which class, minutes attended by each student, reading time, exports |
| **Manager** | Manage people (students, teachers, parents), timetable, notices, reports |
| **Teacher** | Start video classes, mark attendance, give homework and assignments, grade work, enter marks, write chapter notes, chat |
| **Student (Nursery – Class 8)** | Join classes with camera and mic, read NCERT books and notes, submit homework, see their own marks, chat |
| **Parent** | **Grade dashboard** for their child, attendance %, homework status, notices, chat with teachers |

## 3. Features

| # | Feature | How it works |
|---|---|---|
| 1 | **Login with mobile number + password** | Only numbers the school has registered can log in. The school office gives a temporary password; each person sets their own at first login. SMS OTP and Google sign-in can be switched on later. |
| 2 | **Live video classes** | Camera 📸 + mic 🎤, screen sharing for teachers, raise hand, in-class chat, mute and camera controls |
| 3 | **Automatic attendance** | While a student is in a live class, the app checks every 15 seconds that the camera is on and a face is visible (checked on the student's own device, so no video is uploaded). When the teacher ends the class, Present / Late / Absent is filled into the register automatically. The teacher can still correct it. |
| 4 | **Host analytics** | The principal sees each class: who joined, for how many minutes, camera-on %, face-seen %; and per student: classes attended, minutes, books read |
| 5 | **Chat** | One-to-one and class groups between students, teachers and managers, in real time, with file sharing |
| 6 | **Secure files** | Homework and assignment files are stored privately and only people with access can open them (no public links). Size and type limits apply. |
| 7 | **Homework and assignments** | Teacher posts with a due date and attachment, students upload their work, teacher grades it and adds feedback |
| 8 | **Grade dashboard for parents** | Marks by subject and by exam (Unit Test, Half-Yearly, Annual), with charts and trends |
| 9 | **Attendance tracker** | Daily register for each class (P/A/L), monthly summary, CSV export |
| 10 | **Push notifications** | Important notices pop up on phones and computers, even when the app is closed |
| 11 | **NCERT library (Class 1–8)** | All official NCERT books for Class 1–8, English and Hindi medium (e.g. *Mridang*, *Sarangi*, *Joyful Mathematics*, *Santoor*, *Veena*, *Maths Mela*, *Our Wondrous World*, *Curiosity*, *Ganita Prakash*, *Malhar*, *Poorvi*, *Deepakam*), opened chapter by chapter **inside the app**. NCERT has no textbooks for Nursery–UKG; teachers share rhymes and activity sheets there. |
| 12 | **Chapter notes** | Teachers, the principal and managers write notes for each chapter and attach PDFs; students read them next to the book |
| 13 | **Dark mode** | Switch by hand or follow the phone's setting |
| 14 | **Offline support** | The app opens without internet, recently viewed data stays visible, and books and notes can be saved for offline reading |
| 15 | **Multi-language** | English + हिन्दी now; more regional languages can be added later |

## 4. Technology

- **Frontend:** HTML, CSS and JavaScript PWA (no build step), with a service worker for offline use and Web Push
- **Backend:** Node.js + Express (API) + Socket.IO (real-time chat, presence and video signalling)
- **Video:** WebRTC (browser-to-browser video) — the teacher is the hub and each student connects to the teacher
- **Face check:** the browser's FaceDetector, or MediaPipe (runs on the student's device), with a fallback check that the camera is active
- **Data:** a JSON database file on the server, with private file storage
- **NCERT books:** fetched from ncert.nic.in by our server (NCERT blocks showing its PDFs inside other sites), then cached

## 5. Phases

**Phase 1 — Working prototype (now):** all features above, running on one computer with demo accounts. Phones on the same Wi-Fi can open it too; camera access on phones needs HTTPS (Phase 2).

**Phase 2 — Go live (needs your input and accounts):**
- Hosting on a server with a domain and HTTPS
- An SMS provider for real OTP messages (e.g. MSG91, Twilio, or Firebase Auth)
- A Google Cloud OAuth client ID for real "Sign in with Google"
- A TURN server, and for classes of 25+ students on video, a media server (e.g. LiveKit or Jitsi)
- A real database (PostgreSQL) and backups
- Optional Play Store app (wrapping the PWA)

## 6. Demo accounts (Phase 1)

Log in with any of these numbers. Password for every demo account: **school123**.

| Role | Mobile |
|---|---|
| Principal | 9000000001 |
| Manager | 9000000002 |
| Teacher (Science) | 9000000011 |
| Teacher (Maths) | 9000000012 |
| Teacher (Hindi / Sanskrit) | 9000000013 |
| Student (Class 6, Aarav) | 9100000601 |
| Student (Class 8, Ananya) | 9100000801 |
| Parent (of a Nursery child) | 9200009101 |
| Teacher (Pre-primary) | 9000000015 |
| Parent (of Aarav) | 9200000601 |

All names are made-up sample data. The principal can replace them with the real roster.
