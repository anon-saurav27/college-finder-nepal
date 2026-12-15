import { z } from 'zod';
import { paginationQuerySchema } from '@collegenepal/shared';
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import {
  ApplicationStatus,
  ApprovalStatus,
  CollegeProgramStatus,
  createApplicationSchema,
  DocumentType,
  MAX_PAGINATION_LIMIT,
  MAX_UPLOAD_FILES,
  MAX_UPLOAD_SIZE_BYTES,
  updateApplicationStatusSchema,
  calculateAdmissionAward,
  UpdateApplicationStatusInput,
  UserRole,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.module';
import { CollegesModule } from '../colleges/colleges.module';
import { CollegesService } from '../colleges/colleges.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

const applicationListSchema = paginationQuerySchema.partial().extend({
  status: z.nativeEnum(ApplicationStatus).optional(),
  programId: z.string().uuid().optional(),
});

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly collegesService: CollegesService,
  ) {}

  async submitApplication(
    actor: AuthenticatedUser,
    rawBody: any,
    files: Express.Multer.File[] = [],
  ) {
    // Coerce consentGiven when sent via multipart/form-data string "true"
    const normalizedInput = {
      ...rawBody,
      consentGiven:
        rawBody?.consentGiven === true || rawBody?.consentGiven === 'true',
    };

    const validated = new ZodValidationPipe(createApplicationSchema).transform(
      normalizedInput,
      { type: 'body' },
    );

    if (files.length > MAX_UPLOAD_FILES) {
      throw new BadRequestException(`Maximum ${MAX_UPLOAD_FILES} document files are allowed`);
    }

    const cp = this.prisma.state.collegePrograms.find(
      (item) =>
        item.id === validated.collegeProgramId &&
        item.status === CollegeProgramStatus.ACTIVE,
    );
    if (!cp) {
      throw new NotFoundException('Active college program offering not found');
    }

    const college = this.prisma.state.colleges.find(
      (c) =>
        c.id === cp.collegeId &&
        !c.deletedAt &&
        c.approvalStatus === ApprovalStatus.APPROVED,
    );
    if (!college) {
      throw new NotFoundException('College is not available for applications');
    }

    // Prevent duplicate active applications per user + course (regardless of intake)
    const duplicate = this.prisma.state.applications.find(
      (a) =>
        !a.deletedAt &&
        a.userId === actor.sub &&
        a.collegeProgramId === cp.id &&
        a.status !== ApplicationStatus.WITHDRAWN,
    );
    if (duplicate) {
      throw new ConflictException(
        `You have already applied for this course (Status: ${duplicate.status}, ${duplicate.preferredIntake} intake). You cannot submit multiple applications for the same course.`,
      );
    }

    // Validate and store all uploaded files FIRST so invalid files abort before saving application
    const docTypes: DocumentType[] = Array.isArray(rawBody?.docTypes)
      ? rawBody.docTypes
      : typeof rawBody?.docTypes === 'string'
        ? rawBody.docTypes.split(',').map((s: string) => s.trim())
        : [];

    const storedFiles = [];
    try {
      for (const [index, file] of files.entries()) {
        const docType = Object.values(DocumentType).includes(docTypes[index])
          ? docTypes[index] : DocumentType.OTHER;
        storedFiles.push({ ...this.storageService.storePrivateDocument(file), docType });
      }
    } catch (error) {
      for (const doc of storedFiles) this.storageService.deletePrivateDocument(doc.storageKey);
      throw error;
    }

    const now = new Date();
    const appId = this.prisma.uuid();

    const application = {
      id: appId,
      userId: actor.sub,
      collegeProgramId: cp.id,
      preferredIntake: validated.preferredIntake,
      fullName: validated.fullName,
      email: validated.email,
      phone: validated.phone,
      dateOfBirth: validated.dateOfBirth,
      gender: validated.gender,
      address: validated.address,
      gpaOrPercentage: Number(validated.gpaOrPercentage),
      previousInstitution: validated.previousInstitution,
      passingYear: Number(validated.passingYear),
      entranceScore: validated.entranceScore || null,
      statementOfPurpose: validated.statementOfPurpose || null,
      consentGiven: true,
      status: ApplicationStatus.SUBMITTED,
      collegeInternalNotes: null,
      rejectionRemarks: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.prisma.state.applications.push(application);

    storedFiles.forEach((sf) => {
      const docRecord = {
        id: this.prisma.uuid(),
        applicationId: application.id,
        docType: sf.docType,
        originalName: sf.originalName,
        storageKey: sf.storageKey,
        mimeType: sf.mimeType,
        sizeBytes: sf.sizeBytes,
        createdAt: now,
      };
      this.prisma.state.applicationDocuments.push(docRecord);
    });

    this.prisma.state.applicationStatusHistory.push({
      id: this.prisma.uuid(),
      applicationId: application.id,
      fromStatus: null,
      toStatus: ApplicationStatus.SUBMITTED,
      changedById: actor.sub,
      note: 'Application submitted by applicant',
      createdAt: now,
    });

    this.prisma.persistToDisk();
    try {
      await this.prisma.flush();
    } catch (error) {
      for (const doc of storedFiles) this.storageService.deletePrivateDocument(doc.storageKey);
      throw error;
    }
    return this.enrichApplication(application);
  }

  listMyApplications(actor: AuthenticatedUser, query: { page?: number; limit?: number; status?: string }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));

    const items = this.prisma.state.applications
      .filter((a) => {
        if (a.deletedAt || a.userId !== actor.sub) return false;
        if (query.status && a.status !== query.status) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      data: items.slice((page - 1) * limit, page * limit).map((a) => this.enrichApplication(a)),
      meta: { page, limit, total, totalPages },
    };
  }

  private canReviewCollege(actor: AuthenticatedUser, collegeId: string): boolean {
    if (actor.role === UserRole.ADMIN) return true;
    if (actor.role === UserRole.COLLEGE) {
      return (
        actor.collegeId === collegeId &&
        this.prisma.state.colleges.some(
          (c) =>
            c.id === collegeId &&
            !c.deletedAt &&
            c.approvalStatus === ApprovalStatus.APPROVED,
        )
      );
    }
    if (actor.role !== UserRole.UNIVERSITY || !actor.universityId) return false;
    return this.prisma.state.universities.some(u => u.id === actor.universityId && !u.deletedAt && u.approvalStatus === ApprovalStatus.APPROVED) &&
      this.prisma.state.colleges.some(c => c.id === collegeId && !c.deletedAt &&
        c.universityId === actor.universityId && c.approvalStatus === ApprovalStatus.APPROVED && c.affiliationStatus === 'APPROVED');
  }

  listCollegeApplications(
    actor: AuthenticatedUser,
    collegeId: string,
    query: { page?: number; limit?: number; status?: string; programId?: string },
  ) {
    if (!this.canReviewCollege(actor, collegeId)) {
      throw new ForbiddenException('You do not manage admissions for this college.');
    }

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));

    const collegeProgramIds = new Set(
      this.prisma.state.collegePrograms
        .filter((cp) => {
          if (cp.collegeId !== collegeId) return false;
          if (query.programId && cp.programId !== query.programId && cp.id !== query.programId) {
            return false;
          }
          return true;
        })
        .map((cp) => cp.id),
    );

    const items = this.prisma.state.applications
      .filter((a) => {
        if (a.deletedAt || !collegeProgramIds.has(a.collegeProgramId)) return false;
        if (query.status && a.status !== query.status) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      data: items
        .slice((page - 1) * limit, page * limit)
        .map((a) => this.enrichApplication(a, true)),
      meta: { page, limit, total, totalPages },
    };
  }

  async updateApplicationStatus(
    actor: AuthenticatedUser,
    applicationId: string,
    input: UpdateApplicationStatusInput,
  ) {
    const application = this.prisma.state.applications.find(
      (a) => a.id === applicationId && !a.deletedAt,
    );
    if (!application) throw new NotFoundException('Application not found');

    const cp = this.prisma.state.collegePrograms.find(
      (i) => i.id === application.collegeProgramId,
    );
    if (!cp) throw new NotFoundException('Associated college program not found');

    if (!this.canReviewCollege(actor, cp.collegeId)) {
      throw new ForbiddenException('You do not manage admissions for this college.');
    }
    if (actor.role === UserRole.COLLEGE && ![ApplicationStatus.UNDER_REVIEW, ApplicationStatus.ACCEPTED, ApplicationStatus.REJECTED].includes(input.status)) {
      throw new ForbiddenException('Colleges can review, approve, or reject their applications.');
    }
    if (input.award && (actor.role !== UserRole.COLLEGE || actor.collegeId !== cp.collegeId)) {
      throw new ForbiddenException('Only the receiving college can assign an award.');
    }
    if (input.award && input.status !== ApplicationStatus.ACCEPTED) {
      throw new BadRequestException('Assign the award when approving the application.');
    }
    if (application.status === input.status) {
      if (input.award && (application.award?.scholarshipPct !== input.award.scholarshipPct ||
          application.award?.feeWaiver !== input.award.feeWaiver)) {
        throw new ConflictException('This application already has a final decision.');
      }
      return this.enrichApplication(application, true);
    }
    if ([ApplicationStatus.ACCEPTED, ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN].includes(application.status)) {
      throw new ConflictException('This application is already closed.');
    }

    const prevStatus = application.status;
    if (input.award) {
      const fee = this.prisma.getCatalogIndex().feeByCpId.get(cp.id);
      if (!fee) throw new BadRequestException('Publish the program fees before assigning an award.');
      let award;
      try {
        award = calculateAdmissionAward(fee, input.award);
      } catch (err) {
        throw new BadRequestException((err as Error).message);
      }
      if (input.expectedPayable !== undefined && input.expectedPayable !== award.payable) {
        throw new ConflictException('Program fees have changed. Refresh Data and review the new amount.');
      }
      application.award = award;
    }
    application.status = input.status;
    if (input.collegeInternalNotes !== undefined) {
      application.collegeInternalNotes = input.collegeInternalNotes;
    }
    if (input.status === ApplicationStatus.REJECTED) {
      application.rejectionRemarks = input.rejectionRemarks?.trim()
        ? input.rejectionRemarks.trim()
        : null;
    }
    application.updatedAt = new Date();

    this.prisma.state.applicationStatusHistory.push({
      id: this.prisma.uuid(),
      applicationId: application.id,
      fromStatus: prevStatus,
      toStatus: input.status,
      changedById: actor.sub,
      note:
        input.rejectionRemarks?.trim() ||
        input.collegeInternalNotes ||
        `Status updated to ${input.status}`,
      createdAt: new Date(),
    });

    this.prisma.persistToDisk();
    return this.enrichApplication(application, true);
  }

  withdrawApplication(actor: AuthenticatedUser, applicationId: string) {
    const application = this.prisma.state.applications.find(
      (a) => a.id === applicationId && !a.deletedAt,
    );
    if (!application) throw new NotFoundException('Application not found');

    if (actor.role !== UserRole.ADMIN && application.userId !== actor.sub) {
      throw new ForbiddenException('You can only withdraw your own applications');
    }

    const prevStatus = application.status;
    application.status = ApplicationStatus.WITHDRAWN;
    application.updatedAt = new Date();

    this.prisma.state.applicationStatusHistory.push({
      id: this.prisma.uuid(),
      applicationId: application.id,
      fromStatus: prevStatus,
      toStatus: ApplicationStatus.WITHDRAWN,
      changedById: actor.sub,
      note: 'Withdrawn by applicant',
      createdAt: new Date(),
    });

    this.prisma.persistToDisk();
    return this.enrichApplication(application);
  }

  async deleteMyApplicationData(actor: AuthenticatedUser, applicationId: string) {
    const application = this.prisma.state.applications.find(
      (a) => a.id === applicationId && !a.deletedAt,
    );
    if (!application) throw new NotFoundException('Application not found');

    if (actor.role !== UserRole.ADMIN && application.userId !== actor.sub) {
      throw new ForbiddenException('You can only delete your own application data');
    }

    // Delete stored documents from private storage
    const docs = this.prisma.state.applicationDocuments.filter(
      (d) => d.applicationId === application.id,
    );
    this.prisma.state.applicationDocuments =
      this.prisma.state.applicationDocuments.filter(
        (d) => d.applicationId !== application.id,
      );

    application.deletedAt = new Date();
    application.updatedAt = new Date();
    this.prisma.persistToDisk();

    await this.prisma.flush();
    for (const doc of docs) this.storageService.deletePrivateDocument(doc.storageKey);
    return { message: 'Application and associated personal documents deleted permanently' };
  }

  downloadDocumentWithSignedUrl(documentId: string, expires: number, sig: string) {
    this.storageService.verifySignedDownloadUrl(documentId, expires, sig);
    const doc = this.prisma.state.applicationDocuments.find((d) => d.id === documentId);
    if (!doc) throw new NotFoundException('Document record not found');
    const buffer = this.storageService.readPrivateDocument(doc.storageKey);
    return { doc, buffer };
  }

  private enrichApplication(app: any, includeInternalNotes = false) {
    const offering = this.collegesService.getCollegeProgramDetail(app.collegeProgramId);
    const docs = this.prisma.state.applicationDocuments
      .filter((d) => d.applicationId === app.id)
      .map((d) => ({
        ...d,
        signedDownloadUrl: this.storageService.generateSignedDownloadUrl(d.id),
      }));
    const history = this.prisma.state.applicationStatusHistory
      .filter((h) => h.applicationId === app.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    const result: any = {
      ...app,
      offering,
      documents: docs,
      statusHistory: includeInternalNotes ? history : history.map(({ note, ...entry }) => entry),
    };

    if (!includeInternalNotes) {
      delete result.collegeInternalNotes;
    }

    return result;
  }
}

@ApiTags('Applications ("Apply Here")')
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @UseInterceptors(FilesInterceptor('documents', MAX_UPLOAD_FILES, {limits:{fileSize:MAX_UPLOAD_SIZE_BYTES,files:MAX_UPLOAD_FILES,fields:24,fieldSize:64*1024}}))
  @ApiOperation({
    summary: 'Submit an application ("Apply Here") with up to 6 verified documents (PDF/JPG/PNG)',
  })
  async submitApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.applicationsService.submitApplication(user, body, files || []);
  }

  @Get('my')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List authenticated applicant applications with status tracking' })
  listMyApplications(@CurrentUser() user: AuthenticatedUser, @Query(new ZodValidationPipe(applicationListSchema)) query: any) {
    return this.applicationsService.listMyApplications(user, query);
  }

  @Get('college/:collegeId')
  @Roles(UserRole.COLLEGE, UserRole.UNIVERSITY, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List applications received by a college (paginated, filterable)' })
  listCollegeApplications(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeId') collegeId: string,
    @Query(new ZodValidationPipe(applicationListSchema)) query: any,
  ) {
    return this.applicationsService.listCollegeApplications(user, collegeId, query);
  }

  @Patch(':id/status')
  @Roles(UserRole.COLLEGE, UserRole.UNIVERSITY, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update the application decision shown on the student dashboard' })
  async updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateApplicationStatusSchema)) body: any,
  ) {
    return this.applicationsService.updateApplicationStatus(user, id, body);
  }

  @Post(':id/withdraw')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Withdraw an application' })
  withdraw(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.withdrawApplication(user, id);
  }

  @Delete(':id')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'GDPR-style deletion of applicant application data and uploaded files' })
  deleteApplication(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.deleteMyApplicationData(user, id);
  }

  @Public()
  @Get('documents/:docId/download')
  @ApiOperation({ summary: 'Download applicant document via time-limited HMAC signed URL' })
  downloadDocument(
    @Param('docId') docId: string,
    @Query('expires') expires: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    const { doc, buffer } = this.applicationsService.downloadDocumentWithSignedUrl(
      docId,
      Number(expires),
      sig,
    );
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(doc.originalName)}"`,
    );
    res.send(buffer);
  }
}

@Module({
  imports: [CollegesModule],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}

