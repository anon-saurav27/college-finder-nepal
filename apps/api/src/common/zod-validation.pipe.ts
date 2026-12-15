import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { ZodSchema } from 'zod';
import { sanitizePayload } from './sanitize.util';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body' && metadata.type !== 'query') {
      return value;
    }
    const sanitizedInput = sanitizePayload(value);
    const result = this.schema.safeParse(sanitizedInput);

    if (!result.success) {
      const formattedErrors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'root',
        message: issue.message,
      }));
      throw new BadRequestException({
        statusCode: 400,
        error: 'Validation Error',
        message: formattedErrors[0]?.message || 'Invalid request payload',
        errors: formattedErrors,
      });
    }

    return result.data;
  }
}
