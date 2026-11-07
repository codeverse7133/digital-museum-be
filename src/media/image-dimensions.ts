export function readImageDimensions(buffer: Buffer, mime: string): { width: number; height: number } | null {
    if (mime === 'image/png' && buffer.length >= 24 && buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a')
        return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    if (mime === 'image/webp' && buffer.length >= 30 && buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') {
        const kind = buffer.toString('ascii', 12, 16);
        if (kind === 'VP8X') return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
        if (kind === 'VP8L' && buffer[20] === 0x2f) {
            const bits = buffer.readUInt32LE(21);
            return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
        }
        if (kind === 'VP8 ' && buffer.length >= 30) return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
    }
    if (mime === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8) {
        let offset = 2;
        while (offset + 9 < buffer.length) {
            if (buffer[offset] !== 0xff) {
                offset++;
                continue;
            }
            const marker = buffer[offset + 1];
            const length = buffer.readUInt16BE(offset + 2);
            if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker))
                return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
            if (length < 2) break;
            offset += 2 + length;
        }
    }
    return null;
}

export function assertEquirectangularRatio(dimensions: { width: number; height: number }) {
    // Cho phép upload mọi tỷ lệ ảnh (không ép buộc tỷ lệ 2:1 nữa)
    if (dimensions.width <= 0 || dimensions.height <= 0) {
        throw new Error('INVALID_IMAGE_DIMENSIONS');
    }
}
