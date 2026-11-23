import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
@Catch(BadRequestException)
export class StudentValidationFilter implements ExceptionFilter {
  catch(error: BadRequestException, host: ArgumentsHost) {
    const payload = error.getResponse();
    const message =
      typeof payload === 'object' && 'message' in payload
        ? payload.message
        : null;
    host
      .switchToHttp()
      .getResponse<Response>()
      .setHeader('Cache-Control', 'no-store')
      .status(400)
      .json({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Profile validation failed.',
        details: Array.isArray(message)
          ? message
          : typeof message === 'string'
            ? [message]
            : [],
      });
  }
}
