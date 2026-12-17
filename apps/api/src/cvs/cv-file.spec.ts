import { readFile } from 'node:fs/promises';
import { validateCv, DOCX_MIME, CV_MAX_BYTES } from './cv-file.js';
const pdf = Buffer.from('%PDF-1.7\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n');
const file = (
  buffer = pdf,
  originalname = 'cv.pdf',
  mimetype = 'application/pdf',
) => ({ buffer, originalname, mimetype, size: buffer.length });
describe('CV file validation', () => {
  it('accepts PDF signature and EOF with matching name/MIME', async () => {
    expect(await validateCv(file())).toEqual({
      name: 'cv.pdf',
      mimeType: 'application/pdf',
    });
  });
  it('accepts an OOXML DOCX with independent attribute order', async () => {
    const bytes = await readFile('test/fixtures/cv-valid.docx');
    expect((await validateCv(file(bytes, 'cv.docx', DOCX_MIME))).mimeType).toBe(
      DOCX_MIME,
    );
  });
  it.each(['cv-bomb.docx', 'cv-macro.docx'])(
    'rejects unsafe archive %s',
    async (name) => {
      const bytes = await readFile('test/fixtures/' + name);
      await expect(
        validateCv(file(bytes, 'cv.docx', DOCX_MIME)),
      ).rejects.toMatchObject({ status: 415 });
    },
  );
  it.each([
    'cv.exe',
    '../cv.pdf',
    'cv\r\n.pdf',
    'cv\u202e.pdf',
    'x'.repeat(181) + '.pdf',
  ])('rejects unsafe name %s', async (name) => {
    await expect(validateCv(file(pdf, name))).rejects.toMatchObject({
      status: 415,
    });
  });
  it.each([
    Buffer.from('not a pdf'),
    Buffer.from('%PDF-1.7\ntruncated'),
    Buffer.alloc(0),
  ])('rejects forged/empty/truncated bytes', async (bytes) => {
    await expect(validateCv(file(bytes))).rejects.toMatchObject({
      status: 415,
    });
  });
  it('rejects a plain ZIP/forged DOCX and wrong MIME', async () => {
    await expect(
      validateCv(file(pdf, 'cv.docx', DOCX_MIME)),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      validateCv(file(pdf, 'cv.pdf', DOCX_MIME)),
    ).rejects.toMatchObject({ status: 415 });
  });
  it('rejects missing file and mismatched byte counts', async () => {
    await expect(validateCv(undefined)).rejects.toMatchObject({ status: 400 });
    await expect(validateCv({ ...file(), size: 1 })).rejects.toMatchObject({
      status: 415,
    });
  });
  it('rejects excessive bytes defensively', async () => {
    await expect(
      validateCv(file(Buffer.alloc(CV_MAX_BYTES + 1))),
    ).rejects.toMatchObject({ status: 415 });
  });
});

it('accepts exactly the 10 MiB boundary for supported PDF bytes', async () => {
  const bytes = Buffer.alloc(CV_MAX_BYTES, 32);
  bytes.write('%PDF-1.7\n');
  bytes.write('%%EOF\n', bytes.length - 6);
  expect((await validateCv(file(bytes))).mimeType).toBe('application/pdf');
});
