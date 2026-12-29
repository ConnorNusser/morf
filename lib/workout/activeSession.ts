// The running workout's clock, for anything outside the Workout tab. Storage
// publishes here whenever the session is saved or cleared.
export interface ActiveSession {
  startTime: Date;
  pausedAt: Date | null;
  pausedTotalSeconds: number;
}

let current: ActiveSession | null = null;
const listeners = new Set<() => void>();

export function publishActiveSession(session: ActiveSession | null): void {
  current = session;
  listeners.forEach(notify => notify());
}

export const getActiveSession = (): ActiveSession | null => current;

export function subscribeActiveSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
