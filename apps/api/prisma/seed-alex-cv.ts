import { ConfigService } from '@nestjs/config';
import { readFile } from 'node:fs/promises';
import type { Prisma } from '../src/generated/prisma/client.js';
import { CvStorageService } from '../src/cvs/cv-storage.service.js';

const storageKey = '32a20a1d-57f5-40d3-813c-a420496a1521';
const originalName = 'Alex_Nguyen_CV_2026.pdf';

export async function seedAlexCv(tx: Prisma.TransactionClient, studentId: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(260014)::text`;
  const bytes = await readFile(new URL('./fixtures/Alex_Nguyen_CV_2026.pdf', import.meta.url));
  const storage = new CvStorageService(new ConfigService());
  try {
    await storage.write(storageKey, bytes);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    if (!(await storage.read(storageKey, bytes.length)).equals(bytes)) {
      throw new Error('Unexpected content in the demo CV fixture');
    }
  }
  const metadata = { storageKey, sizeBytes: bytes.length, mimeType: 'application/pdf' };
  const legacy = await tx.cv.findFirst({
    where: { studentId, storageKey: 'cvs/alex_nguyen_2026.pdf', deletedAt: null },
    select: { id: true },
  });
  if (legacy) {
    await tx.cv.update({ where: { id: legacy.id }, data: metadata });
  } else {
    await tx.cv.upsert({
      where: { storageKey },
      update: {},
      create: { ...metadata, studentId, originalName },
    });
  }
}
