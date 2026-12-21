// Web Push: subscribe this device so important notices arrive even when the app is closed.
import { state, api, t, toast } from './core.js';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64ToU8 = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...s].map((c) => c.charCodeAt(0))); };

export async function pushStatus() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}
export async function enablePush() {
  if (!pushSupported()) { toast(t('Notifications are not supported on this browser.'), { type: 'error' }); return false; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(t('Notifications are blocked. Allow them in your browser settings.'), { type: 'error' }); return false; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(state.config.vapidPublicKey) }));
    await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
    toast(t('Notifications are on for this device.'), { type: 'success' });
    return true;
  } catch (e) {
    console.warn(e);
    toast(t('Could not turn on notifications on this device.'), { type: 'error' });
    return false;
  }
}
export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) { await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {}); await sub.unsubscribe(); }
}
