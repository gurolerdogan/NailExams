let activeUserId: string | null = null;

export function setActiveUserId(uid: string | null): void {
  activeUserId = uid;
}

export function scopedKey(key: string, uid: string | null = activeUserId): string {
  return uid ? `${key}_${uid}` : key;
}

export function getActiveUserId(): string | null {
  return activeUserId;
}
