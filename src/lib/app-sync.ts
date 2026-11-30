export type AppSyncTopic =
  | 'profile'
  | 'seller'
  | 'items'
  | 'favorites'
  | 'transactions'
  | 'notifications'
  | 'staff-queue';

const EVENT_MAP: Record<AppSyncTopic, string> = {
  profile: 'sfm:profile-updated',
  seller: 'sfm:seller-updated',
  items: 'sfm:items-updated',
  favorites: 'sfm:favorites-updated',
  transactions: 'sfm:transactions-updated',
  notifications: 'sfm:notifications-refresh',
  'staff-queue': 'sfm:staff-queue-updated',
};

export function emitAppSync(...topics: AppSyncTopic[]): void {
  if (typeof window === 'undefined') return;
  for (const topic of topics) {
    window.dispatchEvent(new CustomEvent(EVENT_MAP[topic]));
  }
}

export function subscribeAppSync(
  topics: AppSyncTopic[],
  handler: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const eventNames = topics.map((t) => EVENT_MAP[t]);
  for (const name of eventNames) {
    window.addEventListener(name, handler);
  }
  return () => {
    for (const name of eventNames) {
      window.removeEventListener(name, handler);
    }
  };
}
