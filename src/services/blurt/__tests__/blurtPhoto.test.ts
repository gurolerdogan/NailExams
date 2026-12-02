import {
  resizeTarget,
  MAX_EDGE,
  processPhoto,
  discardTempPhoto,
  pickBlurtPhoto,
} from '../blurtPhoto';

const mockResize = jest.fn();
const mockSaveAsync = jest.fn(async () => ({ uri: 'file:///cache/out.jpg', width: 1, height: 1 }));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: jest.fn(() => {
      const ctx = {
        resize: (...a: unknown[]) => {
          mockResize(...a);
          return ctx;
        },
        renderAsync: async () => ({ saveAsync: mockSaveAsync }),
      };
      return ctx;
    }),
  },
}));
const mockPicker = {
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
};
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: (...a: unknown[]) =>
    mockPicker.requestCameraPermissionsAsync(...a),
  launchCameraAsync: (...a: unknown[]) => mockPicker.launchCameraAsync(...a),
  launchImageLibraryAsync: (...a: unknown[]) => mockPicker.launchImageLibraryAsync(...a),
}));
const mockDelete = jest.fn(async () => {});
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  deleteAsync: (...a: unknown[]) => mockDelete(...(a as [])),
}));

describe('blurt photo processing', () => {
  beforeEach(() => {
    mockResize.mockClear();
    mockSaveAsync.mockClear();
  });

  it('caps the longest edge and never upscales', () => {
    expect(resizeTarget(4032, 3024)).toEqual({ width: MAX_EDGE });
    expect(resizeTarget(3024, 4032)).toEqual({ height: MAX_EDGE });
    expect(resizeTarget(1200, 900)).toBeNull();
  });

  it('always re-encodes to JPEG (strips EXIF) even when no resize is needed', async () => {
    await processPhoto('file:///tmp/in.heic', 800, 600);
    expect(mockResize).not.toHaveBeenCalled();
    expect(mockSaveAsync).toHaveBeenCalledWith(expect.objectContaining({ format: 'jpeg' }));
  });

  it('only deletes temp photos inside the app cache', async () => {
    await discardTempPhoto('file:///docs/blurts/u/b1.jpg');
    await discardTempPhoto(null);
    expect(mockDelete).not.toHaveBeenCalled();
    await discardTempPhoto('file:///cache/ImagePicker/raw.jpg');
    expect(mockDelete).toHaveBeenCalledWith('file:///cache/ImagePicker/raw.jpg', {
      idempotent: true,
    });
  });
});

// ── QA 2.0: the raw picker copy (original EXIF/GPS) never survives ─────────────
describe('pickBlurtPhoto raw copy cleanup (QA 2.0)', () => {
  const picker = mockPicker;

  beforeEach(() => {
    mockDelete.mockClear();
    const asset = {
      canceled: false,
      assets: [{ uri: 'file:///cache/ImagePicker/raw.jpg', width: 4032, height: 3024 }],
    };
    picker.requestCameraPermissionsAsync.mockReset().mockResolvedValue({ granted: true });
    picker.launchCameraAsync.mockReset().mockResolvedValue(asset);
    picker.launchImageLibraryAsync.mockReset().mockResolvedValue(asset);
  });

  it('asks for exif: false and deletes the raw copy after processing', async () => {
    const res = await pickBlurtPhoto('camera');
    expect(res).toEqual({ status: 'ok', tempUri: 'file:///cache/out.jpg' });
    expect(picker.launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ exif: false }));
    expect(mockDelete).toHaveBeenCalledWith('file:///cache/ImagePicker/raw.jpg', {
      idempotent: true,
    });
  });

  it('denied camera permission never opens the camera', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false });
    expect(await pickBlurtPhoto('camera')).toEqual({ status: 'denied' });
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  });

  // QA 2.0 bug 3: the raw picker copy (with EXIF/GPS) must never be left in the cache.
  it('deletes the raw copy even when re-encoding fails', async () => {
    mockSaveAsync.mockImplementationOnce(async () => {
      throw new Error('encode failed');
    });
    await expect(pickBlurtPhoto('library')).rejects.toThrow('encode failed');
    expect(mockDelete).toHaveBeenCalledWith('file:///cache/ImagePicker/raw.jpg', {
      idempotent: true,
    });
  });

  it('deletes the raw camera copy exactly once when processing succeeds', async () => {
    await pickBlurtPhoto('camera');
    expect(
      (mockDelete.mock.calls as unknown[][]).filter(
        (c) => c[0] === 'file:///cache/ImagePicker/raw.jpg',
      ),
    ).toHaveLength(1);
  });
});
