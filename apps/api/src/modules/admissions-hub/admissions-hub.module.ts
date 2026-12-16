import { randomBytes } from 'crypto';
import { isExamPublisher } from '../universities/exam-publishers';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Response } from 'express';
import {
  AnalyticsEventType,
  ApprovalStatus,
  CollegeProgramStatus,
  UpsertStudentProfileInput,
  upsertStudentProfileSchema,
  UserRole,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CollegesModule } from '../colleges/colleges.module';
import { CollegesService } from '../colleges/colleges.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { buildPdfBuffer } from '../../common/pdf-generator.util';

const examInput = z.object({
  name: z.string().trim().min(3).max(160),
  shortCode: z.string().trim().min(1).max(40),
  syllabusSummary: z.string().trim().min(5).max(4000),
  formOpenDate: z.string().date(),
  formDeadline: z.string().date(),
  examDate: z.string().date(),
  examFeeNpr: z.number().int().min(0).max(1000000),
  minGpa: z.number().min(0).max(4),
  applicableStreams: z.array(z.string().trim().min(1).max(60)).min(1).max(12),
  officialUrl: z.string().url().regex(/^https?:\/\//i).max(2048).optional(),
}).strict().refine(v => v.formOpenDate <= v.formDeadline && v.formDeadline <= v.examDate,
  { message: 'Registration must open before the deadline, and the deadline must be on or before the exam.' });

@Injectable()
export class AdmissionsHubService {
  private readonly receiptTokens = new Map<
    string,
    { filename: string; buffer: Buffer; expiresAt: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly collegesService: CollegesService,
  ) {}

  private pruneExpiredReceiptTokens() {
    const now = Date.now();
    for (const [token, entry] of this.receiptTokens.entries()) {
      if (entry.expiresAt <= now) {
        this.receiptTokens.delete(token);
      }
    }
  }

  async publishExam(actor: AuthenticatedUser, input: z.infer<typeof examInput>) {
    const university = this.prisma.state.universities.find(u => u.id === actor.universityId && isExamPublisher(u.id) &&
      !u.deletedAt && u.approvalStatus === ApprovalStatus.APPROVED);
    if (actor.role !== UserRole.UNIVERSITY || !university) throw new ForbiddenException('Only eligible university accounts can publish entrance exams.');
    const id = this.prisma.uuid();
    const now = new Date();
    const exam = { ...input, id, slug: id, universityId: university.id, conductingBody: university.name,
      examDate: new Date(input.examDate), formDeadline: new Date(input.formDeadline),
      formOpenDate: new Date(input.formOpenDate), cutoffNotes: '', officialUrl: input.officialUrl ?? null,
      createdAt: now, updatedAt: now };
    this.prisma.state.entranceExams.push(exam);
    this.prisma.persistToDisk();
    await this.prisma.flush();
    return exam;
  }

  listEntranceExams(universityId?: string) {
    const approved = new Set(this.prisma.state.universities.filter(u => isExamPublisher(u.id) && !u.deletedAt && u.approvalStatus === ApprovalStatus.APPROVED).map(u => u.id));
    const now = Date.now();
    return this.prisma.state.entranceExams
      .filter(e => e.universityId && approved.has(e.universityId) && (!universityId || e.universityId === universityId))
      .sort((a, b) => a.examDate.getTime() - b.examDate.getTime())
      .map((exam) => ({
        ...exam,
        sampleSchedule: ['ioe-entrance-tu', 'tu-bsc-csit-entrance', 'tu-fom-cmat', 'kucat-cbt-ku'].includes(exam.slug),
        daysUntilExam: Math.max(
          0,
          Math.ceil((exam.examDate.getTime() - now) / (1000 * 60 * 60 * 24)),
        ),
        daysUntilDeadline: Math.max(
          0,
          Math.ceil((exam.formDeadline.getTime() - now) / (1000 * 60 * 60 * 24)),
        ),
      }));
  }

  checkEligibility(query: {
    gpa?: string;
    stream?: string;
    level?: string;
    maxFee?: string;
    province?: string;
    accreditation?: string;
  }) {
    const gpa = Number(query.gpa);
    if (Number.isNaN(gpa) || gpa < 0 || gpa > 4.0) {
      throw new BadRequestException('Provide a valid +2 GPA between 0.0 and 4.0');
    }
    const stream = (query.stream || 'Science').trim();
    const streamLower = stream.toLowerCase();

    const eligible: any[] = [];
    const nearMatch: any[] = [];

    for (const cp of this.prisma.state.collegePrograms) {
      if (cp.status !== CollegeProgramStatus.ACTIVE) continue;
      const college = this.prisma.state.colleges.find(
        (c) =>
          c.id === cp.collegeId &&
          !c.deletedAt &&
          c.approvalStatus === ApprovalStatus.APPROVED,
      );
      if (!college) continue;
      const program = this.prisma.state.programs.find(
        (p) => p.id === cp.programId && !p.deletedAt,
      );
      if (!program) continue;

      const streams =
        Array.isArray(program.eligibleStreams) && program.eligibleStreams.length > 0
          ? program.eligibleStreams
          : ['Science', 'Management', 'Humanities'];
      const streamMatch = streams.some((s) => s.toLowerCase() === streamLower);
      if (!streamMatch) continue;

      const detail = this.collegesService.getCollegeProgramDetail(cp.id);

      if (
        query.level &&
        detail.program?.levelName?.toLowerCase() !== query.level.trim().toLowerCase()
      ) {
        continue;
      }

      if (
        query.province &&
        detail.college?.provinceName?.toLowerCase() !== query.province.trim().toLowerCase()
      ) {
        continue;
      }

      if (query.maxFee) {
        const fee = detail.feeStructure?.totalEstimatedFee ?? 0;
        if (fee > Number(query.maxFee)) continue;
      }

      if (query.accreditation) {
        const needle = query.accreditation.trim().toLowerCase();
        const hasAcc =
          (college.accreditations || []).some((a) => a.toLowerCase().includes(needle)) ||
          (program.accreditationBody || '').toLowerCase().includes(needle);
        if (!hasAcc) continue;
      }

      const requiredGpa = Number(cp.minGpa ?? 2.0);
      if (gpa >= requiredGpa) {
        eligible.push({
          ...detail,
          eligibilityMatch: 'ELIGIBLE',
          requiredGpa,
        });
      } else if (gpa >= requiredGpa - 0.25) {
        nearMatch.push({
          ...detail,
          eligibilityMatch: 'NEAR_MATCH',
          requiredGpa,
          gpaGap: Number((requiredGpa - gpa).toFixed(2)),
        });
      }
    }

    const recommendedExams = this.listEntranceExams().filter(
      (exam) =>
        exam.applicableStreams.some((s) => s.toLowerCase() === streamLower) &&
        gpa >= exam.minGpa - 0.2,
    );

    eligible.sort(
      (a, b) =>
        (a.feeStructure?.totalEstimatedFee ?? 0) - (b.feeStructure?.totalEstimatedFee ?? 0),
    );
    nearMatch.sort((a, b) => (a.gpaGap ?? 0) - (b.gpaGap ?? 0));

    return {
      gpa,
      stream,
      eligibleCount: eligible.length,
      nearMatchCount: nearMatch.length,
      eligible,
      nearMatch,
      recommendedExams,
    };
  }

  listScholarships(q: string, page: number, includeExpired: boolean) {
    const idx = this.prisma.getCatalogIndex();
    const now = Date.now();
    const needle = q.trim().toLowerCase();
    const matches = this.prisma.state.scholarships.flatMap(s => {
      const cp = idx.cpById.get(s.collegeProgramId);
      if (!cp || cp.status !== 'ACTIVE') return [];
      const c = idx.collegeById.get(cp.collegeId);
      const p = idx.programById.get(cp.programId);
      if (!c || c.deletedAt || c.approvalStatus !== 'APPROVED' || !p || p.deletedAt) return [];
      const expired = !!s.deadline && s.deadline.getTime() < now;
      if ((!includeExpired && expired) || ![s.title,c.name,p.name,s.criteria].join(' ').toLowerCase().includes(needle)) return [];
      return [{id:s.id,title:s.title,criteria:s.criteria,benefit:s.percentage,college:c.name,program:p.name,
        offeringId:cp.id,deadline:s.deadline,expired}];
    }).sort((a,b) => (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity) || a.id.localeCompare(b.id));
    return {data:matches.slice((page-1)*12,page*12),total:matches.length,page,totalPages:Math.ceil(matches.length/12)};
  }

  getStudentProfile(actor: AuthenticatedUser) {
    const user = this.prisma.state.users.find((u) => u.id === actor.sub && !u.deletedAt);
    const profile = this.prisma.state.studentProfiles.find((p) => p.userId === actor.sub);
    return {
      userId: actor.sub,
      fullName: user?.fullName || '',
      email: user?.email || actor.email,
      phone: profile?.phone ?? user?.phone ?? '',
      dateOfBirth: profile?.dateOfBirth ?? '',
      gender: profile?.gender ?? 'Male',
      address: profile?.address ?? '',
      seeGpa: profile?.seeGpa ?? null,
      plusTwoGpa: profile?.plusTwoGpa ?? null,
      plusTwoStream: profile?.plusTwoStream ?? 'Science',
      plusTwoBoard: profile?.plusTwoBoard ?? 'NEB Nepal',
      previousInstitution: profile?.previousInstitution ?? '',
      passingYear: profile?.passingYear ?? null,
      entranceExamName: profile?.entranceExamName ?? '',
      entranceScore: profile?.entranceScore ?? '',
      citizenshipNo: profile?.citizenshipNo ?? '',
      hasSavedProfile: Boolean(profile),
      updatedAt: profile?.updatedAt ?? null,
    };
  }

  upsertStudentProfile(actor: AuthenticatedUser, input: UpsertStudentProfileInput) {
    const now = new Date();
    let profile = this.prisma.state.studentProfiles.find((p) => p.userId === actor.sub);
    if (!profile) {
      profile = {
        id: this.prisma.uuid(),
        userId: actor.sub,
        phone: input.phone || null,
        dateOfBirth: input.dateOfBirth || null,
        gender: input.gender || null,
        address: input.address || null,
        seeGpa: input.seeGpa ?? null,
        plusTwoGpa: input.plusTwoGpa ?? null,
        plusTwoStream: input.plusTwoStream || null,
        plusTwoBoard: input.plusTwoBoard || null,
        previousInstitution: input.previousInstitution || null,
        passingYear: input.passingYear ?? null,
        entranceExamName: input.entranceExamName || null,
        entranceScore: input.entranceScore || null,
        citizenshipNo: input.citizenshipNo || null,
        createdAt: now,
        updatedAt: now,
      };
      this.prisma.state.studentProfiles.push(profile);
    } else {
      if (input.phone !== undefined) profile.phone = input.phone || null;
      if (input.dateOfBirth !== undefined) profile.dateOfBirth = input.dateOfBirth || null;
      if (input.gender !== undefined) profile.gender = input.gender || null;
      if (input.address !== undefined) profile.address = input.address || null;
      if (input.seeGpa !== undefined) profile.seeGpa = input.seeGpa ?? null;
      if (input.plusTwoGpa !== undefined) profile.plusTwoGpa = input.plusTwoGpa ?? null;
      if (input.plusTwoStream !== undefined) profile.plusTwoStream = input.plusTwoStream || null;
      if (input.plusTwoBoard !== undefined) profile.plusTwoBoard = input.plusTwoBoard || null;
      if (input.previousInstitution !== undefined) {
        profile.previousInstitution = input.previousInstitution || null;
      }
      if (input.passingYear !== undefined) profile.passingYear = input.passingYear ?? null;
      if (input.entranceExamName !== undefined) {
        profile.entranceExamName = input.entranceExamName || null;
      }
      if (input.entranceScore !== undefined) profile.entranceScore = input.entranceScore || null;
      if (input.citizenshipNo !== undefined) profile.citizenshipNo = input.citizenshipNo || null;
      profile.updatedAt = now;
    }

    this.prisma.persistToDisk();
    return this.getStudentProfile(actor);
  }

  buildOfferingPdf(offeringId: string) {
    const detail = this.collegesService.getCollegeProgramDetail(offeringId, {publicOnly:true});
    const col = detail.college;
    const prog = detail.program;
    const uni = detail.university;
    const fee = detail.feeStructure;

    const formatMoney = (n?: number | null) =>
      `NPR ${Number(n || 0).toLocaleString('en-US')}`;

    const syllabusLines: string[] = [];
    for (const term of prog?.syllabus || []) {
      syllabusLines.push(`${term.title} (${term.termCreditHours} Credits):`);
      const subjList = term.subjects
        .map((s: any) => `${s.code} ${s.name} (${s.creditHours} Cr)`)
        .join('; ');
      syllabusLines.push(`  ${subjList}`);
    }

    const pdf = buildPdfBuffer({
      title: `${prog?.name || 'Program'} (${prog?.code || ''})`,
      subtitle: `${col?.name || ''} | Affiliated to ${uni?.name || ''}`,
      metaLines: [
        `Location: ${col?.address || ''}, ${col?.provinceName || ''} | Accreditations: ${(col?.accreditations || []).join(', ') || 'UGC Nepal'}`,
        `Seats: ${detail.seats} | Intake: ${(detail.intakeMonths || []).join(', ')} | Duration: ${prog?.durationYears} Years (${prog?.totalCreditHours} Cr)`,
      ],
      sections: [
        {
          heading: 'Fee Structure (NPR)',
          lines: [
            `Admission Fee: ${formatMoney(fee?.admissionFee)}`,
            `Tuition per ${prog?.structureType === 'YEARLY' ? 'Year' : 'Semester'}: ${formatMoney(fee?.tuitionPerTerm)}`,
            `Other / Exam / Lab Fees: ${formatMoney(fee?.otherFees)}`,
            `Total Estimated Course Fee: ${formatMoney(fee?.totalEstimatedFee)}`,
            fee?.notes ? `Notes: ${fee.notes}` : '',
          ].filter(Boolean),
        },
        {
          heading: 'Scholarships & Financial Aid',
          lines:
            detail.scholarships.length > 0
              ? detail.scholarships.map(
                  (s: any) => `* ${s.title} (Up to ${s.percentage}% waiver) - ${s.criteria}`,
                )
              : ['* Contact admissions office for merit & provincial quota scholarships.'],
        },
        {
          heading: 'Eligibility, Required Documents & Careers',
          lines: [
            `Eligibility: ${detail.eligibility || prog?.baseEligibility || ''} (Minimum GPA: ${detail.minGpa}, Entrance: ${detail.entranceExam})`,
            `Required Documents: ${(detail.requiredDocuments || []).join(', ')}`,
            `Career Prospects: ${detail.careerProspects || prog?.careerProspects || ''}`,
          ],
        },
        {
          heading: 'Academic Syllabus Outline',
          lines: syllabusLines.length > 0 ? syllabusLines : ['Official university syllabus follows academic council guidelines.'],
        },
      ],
    });

    if (col?.id) {
      this.prisma.appendAnalyticsEvent({
        id: this.prisma.uuid(),
        collegeId: col.id,
        eventType: AnalyticsEventType.BROCHURE_DOWNLOAD,
        offeringId: detail.id,
        userId: null,
        createdAt: new Date(),
      });
    }

    return {
      filename: `collegenepal-${prog?.slug || 'program'}-${col?.slug || 'college'}.pdf`,
      buffer: pdf,
    };
  }

  buildCollegePdf(idOrSlug: string) {
    const col = this.collegesService.getByIdOrSlug(idOrSlug, false);
    const formatMoney = (n?: number | null) =>
      `NPR ${Number(n || 0).toLocaleString('en-US')}`;

    const courseLines = (col.offerings || []).map(
      (off: any) =>
        `* ${off.program?.name || off.programName} (${off.program?.levelName || off.levelName}) - ${off.seats} Seats - Total Est. Fee: ${formatMoney(off.feeStructure?.totalEstimatedFee ?? off.totalEstimatedFee)}`,
    );

    const hostelLines = col.hostel?.isAvailable
      ? [
          `On-Campus / Partner Hostel Available | Boys: ${col.hostel.boysAvailable ? 'Yes' : 'No'} | Girls: ${col.hostel.girlsAvailable ? 'Yes' : 'No'}`,
          `Capacity: ${col.hostel.capacity || 'N/A'} | Monthly Fee: ${formatMoney(col.hostel.monthlyFee)}/month`,
          `Facilities: ${(col.hostel.facilities || []).join(', ')}`,
        ]
      : ['Hostel accommodation is not listed on campus.'];

    const pdf = buildPdfBuffer({
      title: col.name,
      subtitle: `College Profile & Admission Brochure | Affiliated to ${col.universityName || ''}`,
      metaLines: [
        `Established: ${col.establishedYear || 'N/A'} | Accreditations: ${(col.accreditations || []).join(', ') || 'UGC Nepal'}`,
        `Address: ${col.address || ''}, ${col.provinceName || ''} | Phone: ${col.contactPhone || ''} | Email: ${col.contactEmail || ''}`,
        col.website ? `Website: ${col.website}` : '',
      ].filter(Boolean),
      sections: [
        {
          heading: 'Campus Overview & Facilities',
          lines: [
            col.description || '',
            `Campus Facilities: ${(col.facilities || []).join(', ') || 'Library, Labs, Seminar Hall'}`,
          ].filter(Boolean),
        },
        {
          heading: `Offered Courses & Fees (${courseLines.length})`,
          lines: courseLines.length > 0 ? courseLines : ['No active programs listed yet.'],
        },
        {
          heading: 'Hostel & Accommodation',
          lines: hostelLines,
        },
      ],
    });

    this.prisma.appendAnalyticsEvent({
      id: this.prisma.uuid(),
      collegeId: col.id,
      eventType: AnalyticsEventType.BROCHURE_DOWNLOAD,
      offeringId: null,
      userId: null,
      createdAt: new Date(),
    });

    return {
      filename: `collegenepal-brochure-${col.slug}.pdf`,
      buffer: pdf,
    };
  }

  buildApplicationReceiptPdf(actor: AuthenticatedUser, applicationId: string) {
    const app = this.prisma.state.applications.find(
      (a) => a.id === applicationId && !a.deletedAt,
    );
    if (!app) {
      throw new NotFoundException('Application not found');
    }
    const cp = this.prisma.state.collegePrograms.find(
      (item) => item.id === app.collegeProgramId,
    );
    const college = cp
      ? this.prisma.state.colleges.find((c) => c.id === cp.collegeId)
      : null;
    const program = cp
      ? this.prisma.state.programs.find((p) => p.id === cp.programId)
      : null;
    const docs = this.prisma.state.applicationDocuments.filter(
      (d) => d.applicationId === app.id,
    );

    // Object-level authorization check
    if (actor.role !== UserRole.ADMIN) {
      const isApplicantOwner = actor.role === UserRole.USER && app.userId === actor.sub;
      const isOwningCollege =
        actor.role === UserRole.COLLEGE && Boolean(cp && actor.collegeId === cp.collegeId);
      if (!isApplicantOwner && !isOwningCollege) {
        throw new ForbiddenException(
          'Object-level authorization denied: You cannot download another student’s application receipt.',
        );
      }
    }

    const pdf = buildPdfBuffer({
      title: 'CollegeNepal Official Application Receipt',
      subtitle: `Application ID: ${app.id} | Current Status: ${app.status}`,
      metaLines: [
        `Submitted At: ${app.createdAt.toISOString().slice(0, 10)} | Preferred Intake: ${app.preferredIntake}`,
      ],
      sections: [
        {
          heading: 'Program & Institution',
          lines: [
            `College: ${college?.name || 'N/A'} (${college?.address || ''})`,
            `Program: ${program?.name || 'N/A'} (${program?.code || ''})`,
          ],
        },
        {
          heading: 'Applicant Details',
          lines: [
            `Full Name: ${app.fullName}`,
            `Email: ${app.email} | Phone: ${app.phone}`,
            `Date of Birth: ${app.dateOfBirth} | Gender: ${app.gender}`,
            `Address: ${app.address}`,
            `Academic Score (+2 GPA / %): ${app.gpaOrPercentage} | Passing Year: ${app.passingYear}`,
            `Previous Institution: ${app.previousInstitution}`,
            app.entranceScore ? `Entrance Score / Roll: ${app.entranceScore}` : '',
          ].filter(Boolean),
        },
        {
          heading: `Uploaded Documents (${docs.length})`,
          lines:
            docs.length > 0
              ? docs.map((d) => `* ${d.originalName} (${d.docType}, ${Math.round(d.sizeBytes / 1024)} KB)`)
              : ['* No supporting files attached at initial submission.'],
        },
        ...(app.award ? [{
          heading: 'Admission award',
          lines: [
            `Program fee: ${app.award.currency} ${app.award.programFee}`,
            `Tuition scholarship (${app.award.scholarshipPct}%): ${app.award.currency} ${app.award.scholarshipAmount}`,
            `Additional fee waiver: ${app.award.currency} ${app.award.feeWaiver}`,
            `Program fee payable: ${app.award.currency} ${app.award.payable}`,
          ],
        }] : []),
      ],
    });

    return {
      filename: `collegenepal-receipt-${app.id.slice(0, 8)}.pdf`,
      buffer: pdf,
    };
  }

  createApplicationReceiptLink(user: AuthenticatedUser, id: string) {
    this.pruneExpiredReceiptTokens();
    const { filename, buffer } = this.buildApplicationReceiptPdf(user, id);
    const token = randomBytes(24).toString('hex');
    const expiresInSeconds = 120;
    this.receiptTokens.set(token, {
      filename,
      buffer,
      expiresAt: Date.now() + expiresInSeconds * 1000,
    });
    return {
      token,
      downloadPath: `/hub/pdf/application/download/${token}`,
      filename,
      expiresInSeconds,
    };
  }

  consumeApplicationReceiptToken(token: string) {
    this.pruneExpiredReceiptTokens();
    const entry = this.receiptTokens.get(token);
    if (!entry || entry.expiresAt <= Date.now()) {
      this.receiptTokens.delete(token);
      throw new NotFoundException('Receipt download link has expired. Please request a new link.');
    }
    return {
      filename: entry.filename,
      buffer: entry.buffer,
    };
  }
}

@ApiTags('Admissions Hub, Eligibility, University Entrance Exams & PDF Exports')
@Controller('hub')
export class AdmissionsHubController {
  constructor(private readonly hubService: AdmissionsHubService) {}

  @Public()
  @Get('exams')
  @ApiOperation({ summary: 'List university entrance exam announcements' })
  listEntranceExams(@Query('universityId', new ZodValidationPipe(z.string().uuid().optional())) universityId?: string) {
    return this.hubService.listEntranceExams(universityId);
  }

  @Post('exams')
  @Roles(UserRole.UNIVERSITY)
  @ApiBearerAuth()
  publishExam(@CurrentUser() actor: AuthenticatedUser, @Body(new ZodValidationPipe(examInput)) input: z.infer<typeof examInput>) {
    return this.hubService.publishExam(actor, input);
  }

  @Public()
  @Get('eligibility')
  @ApiOperation({ summary: 'Check +2 GPA & stream eligibility against all active college offerings' })
  checkEligibility(@Query(new ZodValidationPipe(z.object({
    gpa: z.string().trim().min(1).pipe(z.coerce.number().min(0).max(4)),
    maxFee: z.coerce.number().min(0).optional(), stream: z.string().trim().max(80).optional(),
    level: z.string().trim().max(80).optional(), province: z.string().trim().max(80).optional(),
    accreditation: z.string().trim().max(80).optional(),
  }))) query: any) {
    return this.hubService.checkEligibility(query);
  }

  @Public()
  @Get('scholarships')
  scholarships(@Query('q') q = '', @Query('page') raw = '1', @Query('includeExpired', new ZodValidationPipe(z.enum(['true', 'false']).optional())) expired = 'false') {
    const page = Number(raw);
    if (!Number.isSafeInteger(page) || page < 1 || typeof q !== 'string' || q.length > 200) throw new BadRequestException('Invalid search');
    return this.hubService.listScholarships(q, page, expired === 'true');
  }

  @Get('student-profile')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated student Common Application One-Profile data' })
  getStudentProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.hubService.getStudentProfile(user);
  }

  @Put('student-profile')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save or update authenticated student Common Application One-Profile data' })
  upsertStudentProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(upsertStudentProfileSchema)) body: UpsertStudentProfileInput,
  ) {
    return this.hubService.upsertStudentProfile(user, body);
  }

  @Public()
  @Get('pdf/offering/:id')
  @ApiOperation({ summary: 'Download Offering Fee & Syllabus PDF brochure' })
  downloadOfferingPdf(@Param('id') id: string, @Res() res: Response) {
    const { filename, buffer } = this.hubService.buildOfferingPdf(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }

  @Public()
  @Get('pdf/college/:idOrSlug')
  @ApiOperation({ summary: 'Download College Admission Brochure PDF' })
  downloadCollegePdf(@Param('idOrSlug') idOrSlug: string, @Res() res: Response) {
    const { filename, buffer } = this.hubService.buildCollegePdf(idOrSlug);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }

  @Post('pdf/application/:id/link')
  @Roles(UserRole.USER, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create signed short-lived link for Application Confirmation Receipt PDF' })
  createApplicationReceiptLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.hubService.createApplicationReceiptLink(user, id);
  }

  @Public()
  @Get('pdf/application/download/:token')
  @ApiOperation({ summary: 'Download official Application Confirmation Receipt PDF via signed token' })
  downloadApplicationPdfByToken(@Param('token') token: string, @Res() res: Response) {
    const { filename, buffer } = this.hubService.consumeApplicationReceiptToken(token);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }

  @Get('pdf/application/:id')
  @Roles(UserRole.USER, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Download official Application Confirmation Receipt PDF' })
  downloadApplicationPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } = this.hubService.buildApplicationReceiptPdf(user, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }
}

@Module({
  imports: [CollegesModule],
  controllers: [AdmissionsHubController],
  providers: [AdmissionsHubService],
  exports: [AdmissionsHubService],
})
export class AdmissionsHubModule {}
