import { resizeTarget, MAX_EDGE, processPhoto } from '../blurtPhoto';

const mockResize = jest.fn();
const mockSaveAsync = jest.fn(async () => ({ uri: 'file:///cache/out.jpg', width: 1, height: 1 }));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: jest.fn(() => {
      const ctx = {
        resize: (...a: unknown[]) => { mockResize(...a); return ctx; },
        renderAsync: async () => ({ saveAsync: mockSaveAsync }),
      };
      return ctx;
    }),
  },
}));
jest.mock('expo-image-picker', () => ({}));

describe('blurt photo processing', () => {
  beforeEach(() => { mockResize.mockClear(); mockSaveAsync.mockClear(); });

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
});
