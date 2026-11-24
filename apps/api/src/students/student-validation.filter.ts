import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
@Catch()
export class StudentValidationFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const raw = error instanceof HttpException ? error.getResponse() : null;
    const payload = typeof raw === 'object' && raw !== null ? raw : {};
    const code =
      'code' in payload && typeof payload.code === 'string'
        ? payload.code
        : status === 413
          ? 'FILE_TOO_LARGE'
          : status === 400
            ? 'VALIDATION_ERROR'
            : 'INTERNAL_ERROR';
    const messages: Record<string, string> = {
      VALIDATION_ERROR: 'Request validation failed.',
      FILE_TOO_LARGE: 'The CV exceeds the 10 MiB limit.',
      UNSUPPORTED_CV_TYPE: 'Provide a valid PDF or DOCX file.',
      CV_STORAGE_UNAVAILABLE:
        'CV storage is temporarily unavailable. Try again.',
      AI_CONFIGURATION_ERROR: 'AI configuration is not ready.',
      AI_CONSENT_REQUIRED:
        'Explicit consent is required before external AI processing.',
      CV_ANALYSIS_IN_PROGRESS:
        'Wait for the active analysis to finish before deleting this CV.',
      AUTHENTICATION_REQUIRED: 'A valid session is required.',
      FORBIDDEN: 'Request is not permitted.',
      ACCOUNT_SUSPENDED: 'Account is suspended.',
      RESOURCE_NOT_FOUND: 'Resource not found.',
      PROFILE_ALREADY_EXISTS:
        'The profile already exists. Load it before editing.',
      PROFILE_VERSION_CONFLICT:
        'The profile changed. Reload and review your edits before saving again.',
      INTERNAL_ERROR: 'An unexpected error occurred.',
    };
    const detail = 'message' in payload ? payload.message : null;
    const requestId = randomUUID();
    host
      .switchToHttp()
      .getResponse<Response>()
      .setHeader('Cache-Control', 'no-store')
      .setHeader('X-Request-Id', requestId)
      .status(status)
      .json({
        statusCode: status,
        code,
        message: messages[code] || messages.INTERNAL_ERROR,
        details:
          status === 400
            ? Array.isArray(detail)
              ? detail
              : typeof detail === 'string'
                ? [detail]
                : []
            : [],
        requestId,
      });
  }
}
