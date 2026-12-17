import { describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import {
  COMPANY_LOGO_MAX_BYTES,
  detectAllowedImageMime,
  validateCompanyImageUpload,
} from './company-media.service.js';

describe('company media image validation', () => {
  it('detects PNG, JPEG, and WebP magic bytes and rejects SVG/HTML/text', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'latin1');
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

    expect(detectAllowedImageMime(png)).toBe('image/png');
    expect(detectAllowedImageMime(jpg)).toBe('image/jpeg');
    expect(detectAllowedImageMime(webp)).toBe('image/webp');
    expect(detectAllowedImageMime(svg)).toBeNull();
  });

  it('rejects oversized logos and unsupported payloads', () => {
    const oversizedPng = Buffer.alloc(COMPANY_LOGO_MAX_BYTES + 1);
    oversizedPng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    expect(() =>
      validateCompanyImageUpload({ buffer: oversizedPng }, 'logo'),
    ).toThrow(BadRequestException);

    expect(() =>
      validateCompanyImageUpload(
        { buffer: Buffer.from('<svg></svg>') },
        'cover',
      ),
    ).toThrow(BadRequestException);
  });

  it('accepts valid PNG uploads within size bounds', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const validated = validateCompanyImageUpload({ buffer: png }, 'logo');
    expect(validated).toEqual({
      bytes: png,
      mimeType: 'image/png',
      sizeBytes: png.length,
    });
  });
});
