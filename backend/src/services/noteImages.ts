
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

/**
 * Image upload rules.
 *
 * The declared content type is a hint, not proof: a file claiming to be a PNG
 * that starts with something else is rejected, because this content is served
 * back to browsers.
 */
const SIGNATURES: Array<{ mime: string; bytes: number[]; ext: string }> = [
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47], ext: 'png' },
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff], ext: 'jpg' },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38], ext: 'gif' },
  { mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46], ext: 'webp' },
];

function detectMime(buffer: Buffer): string | null {
  for (const signature of SIGNATURES) {
    const matches = signature.bytes.every((byte, index) => buffer[index] === byte);
    if (matches) return signature.mime;
  }
  return null;
}

export { MAX_IMAGE_BYTES, detectMime, SIGNATURES };