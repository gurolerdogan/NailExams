import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  appendBlurt,
  deleteBlurt,
  loadBlurts,
  MAX_BLURTS,
  latestBlurtByTopic,
  blurtsForTopic,
} from '../blurtStorage';
import { wipeAll, wipeAllForUser } from '../nailexamsStorage';
import { setActiveUserId } from '../userScope';
import { blurtDirFor, photoUri, storeProcessedPhoto } from '../../blurt/blurtFiles';
import { STORAGE_KEYS } from '../keys';
import type { Blurt } from '../../../types/blurt';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// In-memory file system: path → size. Directories are implied by prefixes.
const mockFiles = new Map<string, number>();
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async (p: string) => {
    if (mockFiles.has(p)) return { exists: true, isDirectory: false, size: mockFiles.get(p) };
    const isDir = [...mockFiles.keys()].some((k) => k.startsWith(p));
    return isDir ? { exists: true, isDirectory: true } : { exists: false };
  }),
  makeDirectoryAsync: jest.fn(async () => {}),
  moveAsync: jest.fn(async ({ from, to }: { from: string; to: string }) => {
    mockFiles.set(to, mockFiles.get(from) ?? 1);
    mockFiles.delete(from);
  }),
  deleteAsync: jest.fn(async (p: string) => {
    for (const k of [...mockFiles.keys()]) if (k === p || k.startsWith(p)) mockFiles.delete(k);
  }),
  readDirectoryAsync: jest.fn(async (p: string) =>
    [...mockFiles.keys()].filter((k) => k.startsWith(p)).map((k) => k.slice(p.length)),
  ),
}));

function blurt(over: Partial<Blurt> = {}): Blurt {
  return {
    id: 'b1',
    topicId: 't1',
    subjectId: 's1',
    attemptId: 'a1',
    ts: 1000,
    selfMark: 'some',
    felt: 4,
    saved: 3,
    ...over,
  };
}

async function addPhoto(id: string): Promise<string> {
  mockFiles.set(`file:///cache/${id}.jpg`, 300_000);
  return storeProcessedPhoto(`file:///cache/${id}.jpg`, id);
}

beforeEach(async () => {
  mockFiles.clear();
  await AsyncStorage.clear();
  setActiveUserId('uidA');
});

describe('blurt storage', () => {
  it('stores photos under documentDirectory/blurts/<uid>/ and only the file name in metadata', async () => {
    const name = await addPhoto('b1');
    expect(name).toBe('b1.jpg');
    expect(mockFiles.has('file:///docs/blurts/uidA/b1.jpg')).toBe(true);
    await appendBlurt(blurt({ photoFile: name }));
    const raw = await AsyncStorage.getItem(`${STORAGE_KEYS.blurtsV1}_uidA`);
    expect(raw).toContain('"photoFile":"b1.jpg"');
    expect(raw).not.toContain('file://');
  });

  it('keeps blurts per user scope', async () => {
    await appendBlurt(blurt());
    setActiveUserId('uidB');
    expect(await loadBlurts()).toEqual([]);
  });

  it('sanitises ids so a path cannot escape the blurts folder', () => {
    expect(blurtDirFor('../../etc')).toBe('file:///docs/blurts/______etc/');
    expect(photoUri('../x', 'uidA')).toBe('file:///docs/blurts/uidA/___x.jpg');
  });

  it('deleteBlurt removes the record and its photo', async () => {
    const name = await addPhoto('b1');
    await appendBlurt(blurt({ photoFile: name }));
    await deleteBlurt('b1');
    expect(await loadBlurts()).toEqual([]);
    expect(mockFiles.size).toBe(0);
  });

  it('caps at MAX_BLURTS and deletes the dropped photo', async () => {
    const seed: Blurt[] = Array.from({ length: MAX_BLURTS }, (_, i) =>
      blurt({ id: `old${i}`, ts: i, photoFile: i === 0 ? 'old0.jpg' : undefined }),
    );
    await AsyncStorage.setItem(`${STORAGE_KEYS.blurtsV1}_uidA`, JSON.stringify(seed));
    mockFiles.set('file:///docs/blurts/uidA/old0.jpg', 1);
    await appendBlurt(blurt({ id: 'new', ts: 99999 }));
    const all = await loadBlurts();
    expect(all).toHaveLength(MAX_BLURTS);
    expect(all[0].id).toBe('old1');
    expect(mockFiles.has('file:///docs/blurts/uidA/old0.jpg')).toBe(false);
  });

  it('latest-by-topic and per-topic history are ordered by time', () => {
    const list = [
      blurt({ id: 'x', ts: 5 }),
      blurt({ id: 'y', ts: 9 }),
      blurt({ id: 'z', ts: 1, topicId: 't2' }),
    ];
    expect(latestBlurtByTopic(list).get('t1')?.id).toBe('y');
    expect(blurtsForTopic(list, 't1').map((b) => b.id)).toEqual(['x', 'y']);
  });
});

describe('wipe deletes blurts', () => {
  it('wipeAll (reset) removes NE_BLURTS_V1 and the current user photo folder only', async () => {
    await appendBlurt(blurt({ photoFile: await addPhoto('b1') }));
    mockFiles.set('file:///docs/blurts/uidB/other.jpg', 1);
    await wipeAll();
    expect(await AsyncStorage.getItem(`${STORAGE_KEYS.blurtsV1}_uidA`)).toBeNull();
    expect(mockFiles.has('file:///docs/blurts/uidA/b1.jpg')).toBe(false);
    expect(mockFiles.has('file:///docs/blurts/uidB/other.jpg')).toBe(true);
  });

  it('wipeAllForUser (account delete) removes that uid even after the scope was cleared', async () => {
    await appendBlurt(blurt({ photoFile: await addPhoto('b1') }));
    setActiveUserId(null); // sign-out fires mid-deletion
    await wipeAllForUser('uidA');
    expect(await AsyncStorage.getItem(`${STORAGE_KEYS.blurtsV1}_uidA`)).toBeNull();
    expect([...mockFiles.keys()].some((k) => k.includes('/blurts/uidA/'))).toBe(false);
  });
});
