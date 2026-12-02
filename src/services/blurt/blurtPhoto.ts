import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

/** Longest edge after resize. ~1600 px keeps handwriting legible at ~250–350 KB. */
export const MAX_EDGE = 1600;
export const JPEG_QUALITY = 0.7;

export type PickSource = 'camera' | 'library';

export type PickResult =
  | { status: 'ok'; tempUri: string }
  | { status: 'cancelled' }
  | { status: 'denied' };

/** Resize so the longest edge is ≤ MAX_EDGE (never upscale). Pure; exported for tests. */
export function resizeTarget(
  width: number,
  height: number,
): { width: number } | { height: number } | null {
  if (width <= 0 || height <= 0) return null;
  if (Math.max(width, height) <= MAX_EDGE) return null;
  return width >= height ? { width: MAX_EDGE } : { height: MAX_EDGE };
}

/**
 * Re-encodes through expo-image-manipulator. UIImage.jpegData writes a fresh JPEG from pixels,
 * so the original EXIF (GPS, device, timestamps) is not carried over. Returns a cache URI.
 */
export async function processPhoto(uri: string, width: number, height: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  const target = resizeTarget(width, height);
  if (target) ctx.resize(target);
  const image = await ctx.renderAsync();
  const result = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return result.uri;
}

/**
 * Opens the camera or photo library. The caller must suppress SessionScreen's AppState
 * background-compensation while this is open (the sheet makes the app go inactive).
 */
export async function pickBlurtPhoto(source: PickSource): Promise<PickResult> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { status: 'denied' };
  }
  // The library uses PHPicker on iOS 14+, which needs no photo-library permission.
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
    exif: false,
  };
  const res =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return { status: 'cancelled' };
  const a = res.assets[0];
  try {
    const tempUri = await processPhoto(a.uri, a.width, a.height);
    return { status: 'ok', tempUri };
  } finally {
    // The picker's own copy (original metadata intact) sits in our cache: always remove it,
    // even when re-encoding fails.
    await discardTempPhoto(a.uri);
  }
}

/** Deletes a temp photo, but only inside this app's cache directory. Never throws. */
export async function discardTempPhoto(uri: string | null | undefined): Promise<void> {
  const cache = FileSystem.cacheDirectory;
  if (!uri || !cache || !uri.startsWith(cache)) return;
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}
