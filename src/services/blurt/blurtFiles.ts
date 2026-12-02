import * as FileSystem from 'expo-file-system/legacy';
import { getActiveUserId } from '../storage/userScope';

/**
 * Blurt photos live on the device only: documentDirectory/blurts/<uid>/<blurtId>.jpg.
 * No upload, no sync. They are in the student's own iCloud device backup (their Apple account).
 * Metadata stores the file NAME only; the absolute path is resolved here at runtime because the
 * iOS app container path changes across updates and restores.
 */

const LOCAL_SCOPE = 'local';

function safeSegment(s: string): string {
  // Firebase uids are [A-Za-z0-9]; never let a value escape the blurts folder.
  return s.replace(/[^A-Za-z0-9_-]/g, '_');
}

export function blurtsRoot(): string {
  return `${FileSystem.documentDirectory ?? ''}blurts/`;
}

export function blurtDirFor(uid: string | null): string {
  return `${blurtsRoot()}${safeSegment(uid ?? LOCAL_SCOPE)}/`;
}

export function currentBlurtDir(): string {
  return blurtDirFor(getActiveUserId());
}

export function photoUri(fileName: string, uid: string | null = getActiveUserId()): string {
  return `${blurtDirFor(uid)}${safeSegment(fileName.replace(/\.jpg$/, ''))}.jpg`;
}

async function ensureDir(dir: string): Promise<void> {
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
}

/**
 * Moves an already-processed (resized, EXIF-stripped) JPEG from a temp/cache URI into the
 * current user's blurts folder. Returns the file name to store on the Blurt.
 */
export async function storeProcessedPhoto(tempUri: string, blurtId: string): Promise<string> {
  const dir = currentBlurtDir();
  await ensureDir(dir);
  const fileName = `${safeSegment(blurtId)}.jpg`;
  await FileSystem.moveAsync({ from: tempUri, to: `${dir}${fileName}` });
  return fileName;
}

export async function deletePhotoFile(
  fileName: string,
  uid: string | null = getActiveUserId(),
): Promise<void> {
  await FileSystem.deleteAsync(photoUri(fileName, uid), { idempotent: true });
}

/** Deletes every blurt photo for one user. Used by reset (wipeAll) and account deletion. */
export async function deleteBlurtFolder(uid: string | null): Promise<void> {
  await FileSystem.deleteAsync(blurtDirFor(uid), { idempotent: true });
}

/** Total bytes of the current user's blurt photos (shown in the pack viewer). */
export async function blurtFolderBytes(): Promise<number> {
  const dir = currentBlurtDir();
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) return 0;
  const names = await FileSystem.readDirectoryAsync(dir);
  let total = 0;
  for (const n of names) {
    const f = await FileSystem.getInfoAsync(`${dir}${n}`);
    if (f.exists && !f.isDirectory) total += f.size ?? 0;
  }
  return total;
}
