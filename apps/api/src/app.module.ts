import { CommitWritesInterceptor } from './common/commit-writes.interceptor';
import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { AuthModule } from './modules/auth/auth.module';
import { UniversitiesModule } from './modules/universities/universities.module';
import { ProgramsModule } from './modules/programs/programs.module';
import { CollegesModule } from './modules/colleges/colleges.module';
import { SearchModule } from './modules/search/search.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { StorageModule } from './modules/storage/storage.module';
import { ApplicationsModule } from './modules/applications/applications.module';
import { AdminModule } from './modules/admin/admin.module';
import { AdmissionsHubModule } from './modules/admissions-hub/admissions-hub.module';
import { CommunityModule } from './modules/community/community.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ExportsModule } from './modules/exports/exports.module';
import { CsrfGuard, JwtAuthGuard, RolesGuard } from './common/guards';
import { Public } from './common/decorators';

@ApiTags('Health & Status')
@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'API root status and summary counts' })
  getRootStatus() {
    return {
      service: 'CollegeNepal API',
      version: '1.0.0',
      status: 'ok',
      docs: '/api/docs',
      counts: {
        universities: this.prisma.state.universities.filter((u) => !u.deletedAt).length,
        colleges: this.prisma.state.colleges.filter((c) => !c.deletedAt).length,
        programs: this.prisma.state.programs.filter((p) => !p.deletedAt).length,
        offerings: this.prisma.state.collegePrograms.length,
      },
    };
  }

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Health check endpoint' })
  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      universities: this.prisma.state.universities.length,
      colleges: this.prisma.state.colleges.length,
      programs: this.prisma.state.programs.length,
    };
  }
}

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: Number(process.env.THROTTLE_LIMIT || 120),
      },
    ]),
    PrismaModule,
    StorageModule,
    AuthModule,
    UniversitiesModule,
    ProgramsModule,
    CollegesModule,
    SearchModule,
    FavoritesModule,
    ApplicationsModule,
    AdminModule,
    AdmissionsHubModule,
    CommunityModule,
    AnalyticsModule,
    ExportsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: CommitWritesInterceptor },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
  ],
})
export class AppModule {}
