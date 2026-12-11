// lib/notification-sound.ts - SIM Worth - FIXED: NO '@capacitor/*' imports
// Uses window.Capacitor.Plugins.LocalNotifications instead - no npm package needed

export type NotificationSoundType =
  | "notification"
  | "circle"
  | "game_invite"
  | "game_turn"
  | "game_start"
  | "game_win"
  | "offer"
  | "reaction"
  | "follower"
  | "comment"
  | "message"
  | "system";

const MUTE_KEY = "sim_notif_sound";
const SEEN_KEY = "sim_notif_sound_seen";
const CHANNEL_ID = "sim-worth-notifications";

// Same as window.Capacitor - no import needed
function getCapacitor(): any {
  if (typeof window === "undefined") return null;
  return (window as any).Capacitor || null;
}

function getLocalNotifications(): any {
  return getCapacitor()?.Plugins?.LocalNotifications || null;
}

function isNative(): boolean {
  try { return !!getCapacitor()?.isNativePlatform?.(); } catch { return false; }
}

export function isNotificationSoundMuted(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(MUTE_KEY) === "off";
  } catch {
    return true;
  }
}

export function setNotificationSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "off" : "on");
  } catch {}
}

/**
 * This gate deliberately accepts only Supabase Realtime INSERT payloads.
 * SELECT/GET results, mount effects, page loads and local UI actions are rejected.
 */
export function shouldPlaySound(event: any): boolean {
  if (typeof window === "undefined" || !event || isNotificationSoundMuted()) return false;
  if (event.source !== "supabase-realtime" || event.eventType !== "INSERT") return false;

  const rawTime = event.created_at ?? event.time ?? event.timestamp;
  const eventTime = typeof rawTime === "number"
    ? (rawTime < 10_000_000_000 ? rawTime * 1000 : rawTime)
    : Date.parse(String(rawTime ?? ""));
  if (!Number.isFinite(eventTime)) return false;

  const age = Date.now() - eventTime;
  if (age < -5_000 || age > 60_000) return false;

  const eventId = event.soundEventId ?? event.id;
  if (eventId === undefined || eventId === null || String(eventId).length === 0) return false;

  const key = `${event.source}:${event.table ?? "event"}:${String(eventId)}`;
  try {
    const seen: string[] = JSON.parse(window.localStorage.getItem(SEEN_KEY) || "[]");
    if (seen.includes(key)) return false;
    seen.push(key);
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-200)));
  } catch {
    // If storage is unavailable, do not risk playing a duplicate.
    return false;
  }
  return true;
}

let channelReady = false;
async function ensureAndroidChannel(): Promise<void> {
  if (channelReady) return;
  const LN = getLocalNotifications();
  if (!LN?.createChannel) return;
  try {
    await LN.createChannel({
      id: CHANNEL_ID,
      name: "SIM Worth notifications",
      description: "Invites, messages, offers and activity",
      importance: 5,
      visibility: 1,
      sound: "notif",
      vibration: true,
    });
    channelReady = true;
  } catch {}
}

export async function playNotificationSound(
  type: NotificationSoundType,
  details?: { title?: string; body?: string; id?: string | number }
): Promise<void> {
  if (typeof window === "undefined" || isNotificationSoundMuted()) return;

  const title = details?.title || "SIM Worth";
  const body = details?.body || notificationLabel(type);

  if (isNative()) {
    const LN = getLocalNotifications();
    const Cap = getCapacitor();
    try {
      await LN?.requestPermissions?.();
      if (Cap?.getPlatform?.() === "android") await ensureAndroidChannel();
      const idText = String(details?.id ?? Date.now());
      let stableId = 0;
      for (let i = 0; i < idText.length; i++) stableId = (stableId * 31 + idText.charCodeAt(i)) | 0;
      const notificationId = Math.abs(stableId) % 2_000_000_000 || 1;
      await LN?.schedule({
        notifications: [{
          id: notificationId,
          title,
          body,
          channelId: CHANNEL_ID,
          sound: "notif.mp3",
          schedule: { at: new Date(Date.now() + 250) },
        }],
      });
    } catch (error) {
      console.warn("[SIM-WORTH] Could not schedule notification sound", error);
    }
    return;
  }

  // Browser playback is allowed only after a real Realtime INSERT passes shouldPlaySound().
  try {
    const audio = new Audio("/sounds/notif.mp3");
    audio.volume = 0.9;
    await audio.play();
  } catch {
    // Browser autoplay policy or unavailable audio: stay silent.
  }
}

function notificationLabel(type: NotificationSoundType): string {
  const labels: Record<NotificationSoundType, string> = {
    notification: "You have a new notification",
    circle: "You have a new circle invite",
    game_invite: "You have a new game invite",
    game_turn: "It is your turn",
    game_start: "Your game has started",
    game_win: "You won a game",
    offer: "You received a new offer",
    reaction: "Someone reacted to your post",
    follower: "You have a new follower",
    comment: "Someone commented on your post",
    message: "You received a new message",
    system: "You have a new system notification",
  };
  return labels[type];
}
