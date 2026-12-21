// Face-presence check for automatic attendance. Runs entirely on the student's own device —
// no video or image is uploaded; only "face seen: yes/no" is sent to the server.
// Order: browser FaceDetector API → MediaPipe face detector (loaded on demand) → none (server then uses camera-on time).
const MP_VERSION = '0.10.14';
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MP_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

let shared = null; // load the detector once per page session
async function loadDetector() {
  if ('FaceDetector' in window) {
    try {
      const fd = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
      const probe = document.createElement('canvas'); probe.width = probe.height = 32;
      await fd.detect(probe);
      return { kind: 'native', detect: async (src) => (await fd.detect(src)).length > 0 };
    } catch { /* not usable on this platform */ }
  }
  try {
    const vision = await import(/* @vite-ignore */ `${MP_BASE}/vision_bundle.mjs`);
    const files = await vision.FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
    const fd = await vision.FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: MP_MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.5,
    });
    return { kind: 'mediapipe', detect: async (src) => fd.detect(src).detections.length > 0 };
  } catch (e) {
    console.warn('Face detection unavailable, falling back to camera-on tracking', e);
    return { kind: 'none', detect: null };
  }
}

export async function createPresenceMonitor(video) {
  shared ||= loadDetector();
  const det = await shared;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return {
    kind: det.kind,
    // true = face seen, false = no face, null = cannot tell (no detector or no video yet)
    async check() {
      if (!det.detect || !video.videoWidth) return null;
      canvas.width = 320;
      canvas.height = Math.round((320 * video.videoHeight) / video.videoWidth);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      try { return await det.detect(canvas); } catch { return null; }
    },
  };
}
