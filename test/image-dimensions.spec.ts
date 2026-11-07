import { assertEquirectangularRatio, readImageDimensions } from '../src/media/image-dimensions';

describe('panorama image dimensions', () => {
  it('reads PNG dimensions from the actual IHDR bytes', () => {
    const png = Buffer.alloc(24);
    Buffer.from('89504e470d0a1a0a', 'hex').copy(png, 0);
    png.writeUInt32BE(8192, 16);
    png.writeUInt32BE(4096, 20);
    expect(readImageDimensions(png, 'image/png')).toEqual({ width: 8192, height: 4096 });
  });

  it('rejects a file whose declared MIME is PNG but signature is invalid', () => {
    expect(readImageDimensions(Buffer.from('not a png'), 'image/png')).toBeNull();
  });

  it('accepts 2:1 equirectangular images and rejects ordinary aspect ratios', () => {
    expect(() => assertEquirectangularRatio({width:8192,height:4096})).not.toThrow();
    expect(() => assertEquirectangularRatio({width:4000,height:3000})).toThrow('PANORAMA_ASPECT_RATIO_MUST_BE_2_TO_1');
  });

  it('does not infer dimensions for unsupported image MIME', () => {
    expect(readImageDimensions(Buffer.alloc(32), 'image/gif')).toBeNull();
  });
});
