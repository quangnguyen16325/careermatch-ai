import {
  BadRequestException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { fromBuffer, type Entry, type ZipFile } from 'yauzl';
export const CV_MAX_BYTES = 10 * 1024 * 1024;
export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export interface CvUpload {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}
function invalid(): never {
  throw new UnsupportedMediaTypeException({ code: 'UNSUPPORTED_CV_TYPE' });
}
// Inspect every ZIP entry with bounded decompression, without extracting paths to disk.
async function isDocx(buffer: Buffer): Promise<boolean> {
  return new Promise((resolve) => {
    let zip: ZipFile | undefined;
    let done = false,
      entries = 0,
      total = 0;
    let contentTypes = '',
      document = '';
    const names = new Set<string>();
    const finish = (result: boolean) => {
      if (done) return;
      done = true;
      zip?.close();
      resolve(result);
    };
    fromBuffer(
      buffer,
      { lazyEntries: true, validateEntrySizes: true },
      (error, opened) => {
        if (error || !opened) return finish(false);
        zip = opened;
        zip.on('error', () => finish(false));
        zip.on('end', () =>
          finish(
            (contentTypes.match(/<Override\b[^>]*>/g) || []).some(
              (tag) =>
                /PartName=["']\/word\/document\.xml["']/.test(tag) &&
                /ContentType=["']application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document\.main\+xml["']/.test(
                  tag,
                ),
            ) &&
              /<w:document\b/.test(document) &&
              !contentTypes.includes('macroEnabled') &&
              !/<!DOCTYPE|<!ENTITY/i.test(contentTypes + document),
          ),
        );
        zip.on('entry', (entry: Entry) => {
          if (done) return;
          if (
            ++entries > 256 ||
            names.has(entry.fileName) ||
            entry.isEncrypted() ||
            ![0, 8].includes(entry.compressionMethod) ||
            entry.uncompressedSize > 20 * 1024 * 1024 ||
            /(^|\/)\.\.(\/|$)|\\|^\//.test(entry.fileName) ||
            /vbaProject\.bin$/i.test(entry.fileName)
          )
            return finish(false);
          names.add(entry.fileName);
          if (entry.fileName.endsWith('/')) return zip!.readEntry();
          zip!.openReadStream(entry, (streamError, stream) => {
            if (streamError || !stream) return finish(false);
            const relevant =
              entry.fileName === '[Content_Types].xml' ||
              entry.fileName === 'word/document.xml';
            const chunks: Buffer[] = [];
            let size = 0;
            stream.on('error', () => finish(false));
            stream.on('data', (chunk: Buffer) => {
              size += chunk.length;
              total += chunk.length;
              if (
                total > 20 * 1024 * 1024 ||
                (relevant && size > 1024 * 1024)
              ) {
                stream.destroy();
                finish(false);
                return;
              }
              if (relevant) chunks.push(chunk);
            });
            stream.on('end', () => {
              if (done) return;
              if (entry.fileName === '[Content_Types].xml')
                contentTypes = Buffer.concat(chunks).toString('utf8');
              if (entry.fileName === 'word/document.xml')
                document = Buffer.concat(chunks).toString('utf8');
              zip!.readEntry();
            });
          });
        });
        zip.readEntry();
      },
    );
  });
}
export async function validateCv(file: CvUpload | undefined) {
  if (!file)
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Provide exactly one file.',
    });
  if (
    !file.buffer.length ||
    file.size !== file.buffer.length ||
    file.size > CV_MAX_BYTES
  )
    invalid();
  const name = file.originalname.normalize('NFC');
  if (
    name.length > 180 ||
    name.includes('/') ||
    name.includes('\\') ||
    /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)
  )
    invalid();
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
  if (
    ext === '.pdf' &&
    file.mimetype === 'application/pdf' &&
    /^%PDF-(?:1\.[0-7]|2\.0)(?:\r|\n)/.test(
      file.buffer.subarray(0, 12).toString('latin1'),
    ) &&
    /%%EOF\s*$/.test(file.buffer.subarray(-1024).toString('latin1'))
  )
    return { name, mimeType: 'application/pdf' };
  if (
    ext === '.docx' &&
    file.mimetype === DOCX_MIME &&
    (await isDocx(file.buffer))
  )
    return { name, mimeType: DOCX_MIME };
  invalid();
}
