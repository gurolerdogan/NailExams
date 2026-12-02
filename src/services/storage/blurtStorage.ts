import { getJson, setJson } from './storage';
import { STORAGE_KEYS } from './keys';
import { deletePhotoFile } from '../blurt/blurtFiles';
import type { Blurt } from '../../types/blurt';

/**
 * NE_BLURTS_V1: blurt metadata (typed text, photo file name, self-mark). Device-only.
 * Additive key: nothing else reads it, no migration. Never pass these records to logEvent.
 */
export const MAX_BLURTS = 2000;

export async function loadBlurts(): Promise<Blurt[]> {
  return getJson<Blurt[]>(STORAGE_KEYS.blurtsV1, []);
}

export async function appendBlurt(blurt: Blurt): Promise<void> {
  const current = await loadBlurts();
  let next = [...current, blurt];
  if (next.length > MAX_BLURTS) {
    const dropped = next.slice(0, next.length - MAX_BLURTS);
    next = next.slice(next.length - MAX_BLURTS);
    for (const b of dropped) {
      if (b.photoFile) await deletePhotoFile(b.photoFile).catch(() => {});
    }
  }
  await setJson(STORAGE_KEYS.blurtsV1, next);
}

export async function deleteBlurt(id: string): Promise<void> {
  const current = await loadBlurts();
  const target = current.find((b) => b.id === id);
  if (!target) return;
  if (target.photoFile) await deletePhotoFile(target.photoFile).catch(() => {});
  await setJson(
    STORAGE_KEYS.blurtsV1,
    current.filter((b) => b.id !== id),
  );
}

/** Oldest → newest. */
export function blurtsForTopic(blurts: Blurt[], topicId: string): Blurt[] {
  return blurts.filter((b) => b.topicId === topicId).sort((a, b) => a.ts - b.ts);
}

export function latestBlurtByTopic(blurts: Blurt[]): Map<string, Blurt> {
  const map = new Map<string, Blurt>();
  for (const b of blurts) {
    const cur = map.get(b.topicId);
    if (!cur || b.ts > cur.ts) map.set(b.topicId, b);
  }
  return map;
}
