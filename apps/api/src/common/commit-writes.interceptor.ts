import { CallHandler, ExecutionContext, Injectable, NestInterceptor, ServiceUnavailableException } from '@nestjs/common';
import { mergeMap } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CommitWritesInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const method = context.switchToHttp().getRequest().method;
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next.handle();
    return next.handle().pipe(mergeMap(async result => {
      try {
        await this.prisma.flush();
      } catch {
        throw new ServiceUnavailableException('The change could not be saved. Please try again.');
      }
      return result;
    }));
  }
}
