/**
 * Story conversations the player has already heard. First meetings stop the fight; repeats do not.
 */
import { STORAGE_KEYS } from './storageKeys';

export function loadSeenChatterIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.SEEN_CHATTER) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function markChatterSeen(id: string): void {
  const seen = loadSeenChatterIds();
  if (seen.includes(id)) return;
  try {
    localStorage.setItem(STORAGE_KEYS.SEEN_CHATTER, JSON.stringify([...seen, id]));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSeenChatter(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.SEEN_CHATTER);
  } catch {
    // Ignore storage errors
  }
}
