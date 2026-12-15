import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import {
  AnalyticsEventType,
  ApplicationStatus,
  TrackAnalyticsInput,
  trackAnalyticsSchema,
  UserRole,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  trackEvent(input: TrackAnalyticsInput, actor?: AuthenticatedUser) {
    const college = this.prisma.state.colleges.find(
      (c) => c.id === input.collegeId && !c.deletedAt,
    );
    if (!college) {
      throw new NotFoundException('College not found');
    }

    this.prisma.appendAnalyticsEvent({
      id: this.prisma.uuid(),
      collegeId: college.id,
      eventType: input.eventType,
      offeringId: input.offeringId || null,
      userId: actor?.sub || null,
      createdAt: new Date(),
    });

    return { tracked: true, collegeId: college.id, eventType: input.eventType };
  }

  private assertCollegeAccess(actor: AuthenticatedUser, collegeId: string) {
    if (actor.role === UserRole.ADMIN) return;
    if (actor.role !== UserRole.COLLEGE || actor.collegeId !== collegeId) {
      throw new ForbiddenException(
        'Object-level authorization denied: You can only view analytics and leads for your own college.',
      );
    }
  }

  getCollegeFunnel(actor: AuthenticatedUser, collegeId: string) {
    this.assertCollegeAccess(actor, collegeId);
    const college = this.prisma.state.colleges.find(
      (c) => c.id === collegeId && !c.deletedAt,
    );
    if (!college) throw new NotFoundException('College not found');

    const events = this.prisma.state.analyticsEvents.filter((e) => e.collegeId === collegeId);
    const pageViews = events.filter((e) => e.eventType === AnalyticsEventType.PAGE_VIEW).length;
    const brochureDownloads = events.filter(
      (e) => e.eventType === AnalyticsEventType.BROCHURE_DOWNLOAD,
    ).length;
    const offeringViews = events.filter(
      (e) => e.eventType === AnalyticsEventType.OFFERING_VIEW,
    ).length;

    const collegeOfferings = this.prisma.state.collegePrograms.filter(
      (cp) => cp.collegeId === collegeId,
    );
    const cpIds = new Set(collegeOfferings.map((cp) => cp.id));

    const shortlists = this.prisma.state.favorites.filter((f) =>
      cpIds.has(f.collegeProgramId),
    ).length;

    const inquiryStudentIds = new Set(
      this.prisma.state.inquiryMessages
        .filter((m) => m.collegeId === collegeId)
        .map((m) => m.studentUserId),
    );

    const apps = this.prisma.state.applications.filter(
      (a) => !a.deletedAt && cpIds.has(a.collegeProgramId),
    );
    const applicationsTotal = apps.length;
    const applicationsAccepted = apps.filter(
      (a) => a.status === ApplicationStatus.ACCEPTED,
    ).length;

    const denominator = Math.max(1, pageViews + shortlists);
    const conversionRatePct = Number(((applicationsTotal / denominator) * 100).toFixed(1));

    const programBreakdown = collegeOfferings.map((cp) => {
      const prog = this.prisma.state.programs.find((p) => p.id === cp.programId);
      const count = apps.filter((a) => a.collegeProgramId === cp.id).length;
      const favCount = this.prisma.state.favorites.filter(
        (f) => f.collegeProgramId === cp.id,
      ).length;
      return {
        collegeProgramId: cp.id,
        programName: prog?.name || 'Program',
        seats: cp.seats,
        applicationsCount: count,
        shortlistsCount: favCount,
      };
    });

    return {
      collegeId,
      collegeName: college.name,
      pageViews,
      brochureDownloads,
      offeringViews,
      shortlists,
      inquiryThreads: inquiryStudentIds.size,
      applicationsTotal,
      applicationsAccepted,
      conversionRatePct,
      programBreakdown,
    };
  }

  exportLeadsCsv(actor: AuthenticatedUser, collegeId: string): string {
    this.assertCollegeAccess(actor, collegeId);
    const college = this.prisma.state.colleges.find(
      (c) => c.id === collegeId && !c.deletedAt,
    );
    if (!college) throw new NotFoundException('College not found');

    const cpIds = new Set(
      this.prisma.state.collegePrograms
        .filter((cp) => cp.collegeId === collegeId)
        .map((cp) => cp.id),
    );

    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const lines: string[] = [
      'LeadType,Name,Email,Phone,Program,Status,CreatedAt',
    ];

    const apps = this.prisma.state.applications.filter(
      (a) => !a.deletedAt && cpIds.has(a.collegeProgramId),
    );
    for (const app of apps) {
      const cp = this.prisma.state.collegePrograms.find((x) => x.id === app.collegeProgramId);
      const prog = cp ? this.prisma.state.programs.find((p) => p.id === cp.programId) : null;
      lines.push(
        [
          'APPLICATION',
          app.fullName,
          app.email,
          app.phone,
          prog?.name || 'Program',
          app.status,
          app.createdAt.toISOString(),
        ]
          .map(escapeCsv)
          .join(','),
      );
    }

    return lines.join('\n');
  }
}

@ApiTags('College Analytics & Lead CRM')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Public()
  @Post('track')
  @ApiOperation({ summary: 'Track anonymous or authenticated page view / brochure / shortlist event' })
  track(
    @Body(new ZodValidationPipe(trackAnalyticsSchema)) body: TrackAnalyticsInput,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.analyticsService.trackEvent(body, user);
  }

  @Get('college/:collegeId')
  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get college conversion funnel analytics and lead breakdown' })
  getCollegeFunnel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeId') collegeId: string,
  ) {
    return this.analyticsService.getCollegeFunnel(user, collegeId);
  }

  @Get('college/:collegeId/export-csv')
  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Export college applications as CSV' })
  exportCsv(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeId') collegeId: string,
    @Res() res: Response,
  ) {
    const csv = this.analyticsService.exportLeadsCsv(user, collegeId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="collegenepal-leads-${collegeId.slice(0, 8)}.csv"`,
    );
    return res.send(csv);
  }
}

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
