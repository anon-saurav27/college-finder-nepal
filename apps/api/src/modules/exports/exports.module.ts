import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Param,
  Post,
  Query,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { createHmac, timingSafeEqual } from 'crypto';
import type { Response } from 'express';
import * as XLSX from 'xlsx';
import { UserRole } from '@collegenepal/shared';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { buildTablePdfBuffer, PdfTableSection } from '../../common/pdf-generator.util';
import { CollegeRecord, PrismaService, UniversityRecord } from '../../prisma/prisma.service';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';
export type ExportDataset =
  | 'courses'
  | 'offerings'
  | 'colleges'
  | 'universities'
  | 'applications'
  | 'users'
  | 'all';

type CellPrimitive = string | number | boolean | null | undefined;

interface ExportColumn {
  key: string;
  header: string;
  pdf?: boolean;
  pdfWeight?: number;
}

interface ExportTable {
  sheetName: string;
  heading: string;
  columns: ExportColumn[];
  rows: Record<string, CellPrimitive>[];
}

type ResolvedScope =
  | { role: UserRole.ADMIN; scopeName: string; scopeSlug: string }
  | { role: UserRole.UNIVERSITY; scopeName: string; scopeSlug: string; university: UniversityRecord }
  | { role: UserRole.COLLEGE; scopeName: string; scopeSlug: string; college: CollegeRecord };

const VALID_FORMATS = new Set<ExportFormat>(['csv', 'xlsx', 'pdf']);
const VALID_DATASETS = new Set<ExportDataset>([
  'courses',
  'offerings',
  'colleges',
  'universities',
  'applications',
  'users',
  'all',
]);

@Injectable()
export class ExportsService {
  constructor(private readonly prisma: PrismaService) {}

  exportDataset(
    actor: AuthenticatedUser,
    rawDataset: string,
    rawFormat?: string,
    rawIncludeDeleted?: string,
  ): { buffer: Buffer; contentType: string; filename: string } {
    const format = (rawFormat || 'csv').trim().toLowerCase() as ExportFormat;
    if (!VALID_FORMATS.has(format)) {
      throw new BadRequestException(
        'Invalid export format. Supported formats: csv, xlsx, pdf.',
      );
    }

    const normalizedRaw = (rawDataset || '').trim().toLowerCase();
    const dataset = (normalizedRaw === 'programs' ? 'courses' : normalizedRaw) as ExportDataset;
    if (!VALID_DATASETS.has(dataset)) {
      throw new BadRequestException(
        'Invalid export dataset. Supported datasets: courses, offerings, colleges, universities, applications, users, all.',
      );
    }

    if (dataset === 'users' && actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only administrators can export platform user accounts.');
    }

    const scope = this.resolveScope(actor);
    const includeDeleted =
      actor.role === UserRole.ADMIN &&
      ['true', '1', 'yes'].includes(String(rawIncludeDeleted || '').trim().toLowerCase());

    const tables = this.buildTablesForDataset(scope, dataset, includeDeleted);
    const generatedAt = new Date().toISOString();
    const dateStamp = generatedAt.slice(0, 10);
    const titleMap: Record<ExportDataset, string> = {
      courses: scope.role === UserRole.COLLEGE ? 'College Courses & Fees Export' : 'Courses & Programs Export',
      offerings: 'College Course Offerings Export',
      colleges: 'Colleges Directory Export',
      universities: 'Universities Directory Export',
      applications: 'Student Applications Export',
      users: 'Platform Accounts Export',
      all: 'Complete Platform Data Export',
    };

    const title = titleMap[dataset];
    const subtitle = `Scope: ${scope.scopeName} | Role: ${scope.role}`;
    const metaLines = [
      `Generated At: ${generatedAt}`,
      `Dataset: ${dataset.toUpperCase()} | Format: ${format.toUpperCase()} | Records: ${tables.reduce((sum, t) => sum + t.rows.length, 0)}`,
      ...(includeDeleted ? ['Filter: Including soft-deleted records'] : ['Filter: Active records only']),
    ];

    const safeSlug = scope.scopeSlug.replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '') || 'export';
    const baseFilename = `collegenepal-${safeSlug}-${dataset}-${dateStamp}`;

    if (format === 'csv') {
      const csvText = this.serializeCsv(tables);
      return {
        buffer: Buffer.from(`\uFEFF${csvText}`, 'utf-8'),
        contentType: 'text/csv; charset=utf-8',
        filename: `${baseFilename}.csv`,
      };
    }

    if (format === 'xlsx') {
      return {
        buffer: this.serializeXlsx(title, subtitle, metaLines, tables),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${baseFilename}.xlsx`,
      };
    }

    return {
      buffer: this.serializePdf(title, subtitle, metaLines, tables),
      contentType: 'application/pdf',
      filename: `${baseFilename}.pdf`,
    };
  }

  private resolveScope(actor: AuthenticatedUser): ResolvedScope {
    if (actor.role === UserRole.ADMIN) {
      return {
        role: UserRole.ADMIN,
        scopeName: 'Platform-Wide (Administrator)',
        scopeSlug: 'admin',
      };
    }

    if (actor.role === UserRole.UNIVERSITY) {
      const ownedDeleted = this.prisma.state.universities.some(
        (u) => u.userId === actor.sub && !!u.deletedAt,
      );
      if (ownedDeleted) {
        throw new ForbiddenException(
          'Your university account has been soft-deleted. Submit a restore and approval request to the administrator.',
        );
      }
      const university = this.prisma.state.universities.find(
        (u) => u.id === actor.universityId && !u.deletedAt,
      );
      if (!university) {
        throw new ForbiddenException('No active university profile found for this account.');
      }
      return {
        role: UserRole.UNIVERSITY,
        scopeName: university.name,
        scopeSlug: university.slug || 'university',
        university,
      };
    }

    if (actor.role === UserRole.COLLEGE) {
      const ownedDeleted = this.prisma.state.colleges.some(
        (c) => c.userId === actor.sub && !!c.deletedAt,
      );
      if (ownedDeleted) {
        throw new ForbiddenException(
          'Your college account has been soft-deleted. Submit a restore and approval request to the administrator.',
        );
      }
      const college = this.prisma.state.colleges.find(
        (c) => c.id === actor.collegeId && !c.deletedAt,
      );
      if (!college) {
        throw new ForbiddenException('No active college profile found for this account.');
      }
      return {
        role: UserRole.COLLEGE,
        scopeName: college.name,
        scopeSlug: college.slug || 'college',
        college,
      };
    }

    throw new ForbiddenException('Export access requires Administrator, University, or College role.');
  }

  private buildTablesForDataset(
    scope: ResolvedScope,
    dataset: ExportDataset,
    includeDeleted: boolean,
  ): ExportTable[] {
    if (dataset === 'universities') return [this.buildUniversitiesTable(scope, includeDeleted)];
    if (dataset === 'colleges') return [this.buildCollegesTable(scope, includeDeleted)];
    if (dataset === 'courses') return [this.buildCoursesTable(scope, includeDeleted)];
    if (dataset === 'offerings') return [this.buildOfferingsTable(scope, includeDeleted)];
    if (dataset === 'applications') return [this.buildApplicationsTable(scope)];
    if (dataset === 'users') return [this.buildUsersTable(includeDeleted)];

    // dataset === 'all'
    if (scope.role === UserRole.ADMIN) {
      return [
        this.buildUniversitiesTable(scope, includeDeleted),
        this.buildCollegesTable(scope, includeDeleted),
        this.buildCoursesTable(scope, includeDeleted),
        this.buildOfferingsTable(scope, includeDeleted),
        this.buildApplicationsTable(scope),
        this.buildUsersTable(includeDeleted),
      ];
    }

    if (scope.role === UserRole.UNIVERSITY) {
      return [
        this.buildUniversitiesTable(scope, false),
        this.buildCollegesTable(scope, false),
        this.buildCoursesTable(scope, false),
        this.buildOfferingsTable(scope, false),
        this.buildApplicationsTable(scope),
      ];
    }

    return [
      this.buildCollegesTable(scope, false),
      this.buildUniversitiesTable(scope, false),
      this.buildCoursesTable(scope, false),
      this.buildApplicationsTable(scope),
    ];
  }

  private buildUniversitiesTable(scope: ResolvedScope, includeDeleted: boolean): ExportTable {
    const idx = this.prisma.getCatalogIndex();
    let list: UniversityRecord[];
    if (scope.role === UserRole.ADMIN) {
      list = this.prisma.state.universities.filter((u) => includeDeleted || !u.deletedAt);
    } else if (scope.role === UserRole.UNIVERSITY) {
      list = [scope.university];
    } else {
      const affiliated = idx.uniById.get(scope.college.universityId);
      list = affiliated && !affiliated.deletedAt ? [affiliated] : [];
    }

    return {
      sheetName: 'Universities',
      heading: 'Universities Directory',
      columns: [
        { key: 'name', header: 'Name', pdf: true, pdfWeight: 2.3 },
        { key: 'slug', header: 'Slug', pdf: false },
        { key: 'establishedYear', header: 'Established', pdf: true, pdfWeight: 0.9 },
        { key: 'address', header: 'Address', pdf: true, pdfWeight: 1.8 },
        { key: 'approvalStatus', header: 'Approval Status', pdf: true, pdfWeight: 1.1 },
        { key: 'programsCount', header: 'Programs', pdf: true, pdfWeight: 0.8 },
        { key: 'collegesCount', header: 'Colleges', pdf: true, pdfWeight: 0.8 },
        { key: 'contactEmail', header: 'Contact Email', pdf: true, pdfWeight: 1.7 },
        { key: 'contactPhone', header: 'Contact Phone', pdf: false },
        { key: 'website', header: 'Website', pdf: false },
        { key: 'recordState', header: 'Record State', pdf: true, pdfWeight: 1.0 },
      ],
      rows: list.map((u) => ({
        name: u.name,
        slug: u.slug,
        establishedYear: u.establishedYear ?? '',
        address: u.address || 'Nepal',
        approvalStatus: u.approvalStatus,
        programsCount: idx.progCountByUniId.get(u.id) || 0,
        collegesCount: idx.colCountByUniId.get(u.id) || 0,
        contactEmail: u.contactEmail || '',
        contactPhone: u.contactPhone || '',
        website: u.website || '',
        recordState: u.deletedAt ? 'Soft-Deleted' : 'Active',
      })),
    };
  }

  private buildCollegesTable(scope: ResolvedScope, includeDeleted: boolean): ExportTable {
    const idx = this.prisma.getCatalogIndex();
    let list: CollegeRecord[];
    if (scope.role === UserRole.ADMIN) {
      list = this.prisma.state.colleges.filter((c) => includeDeleted || !c.deletedAt);
    } else if (scope.role === UserRole.UNIVERSITY) {
      list = this.prisma.state.colleges.filter(
        (c) => c.universityId === scope.university.id && !c.deletedAt,
      );
    } else {
      list = [scope.college];
    }

    return {
      sheetName: 'Colleges',
      heading: 'Colleges Directory',
      columns: [
        { key: 'name', header: 'College Name', pdf: true, pdfWeight: 2.2 },
        { key: 'universityName', header: 'Affiliated University', pdf: true, pdfWeight: 1.9 },
        { key: 'province', header: 'Province', pdf: true, pdfWeight: 1.1 },
        { key: 'district', header: 'District', pdf: true, pdfWeight: 1.1 },
        { key: 'address', header: 'Address', pdf: false },
        { key: 'institutionType', header: 'Type', pdf: false },
        { key: 'approvalStatus', header: 'Approval Status', pdf: true, pdfWeight: 1.0 },
        { key: 'affiliationStatus', header: 'Affiliation', pdf: true, pdfWeight: 1.0 },
        { key: 'activeCourses', header: 'Courses', pdf: true, pdfWeight: 0.7 },
        { key: 'hostelAvailable', header: 'Hostel', pdf: false },
        { key: 'contactEmail', header: 'Email', pdf: false },
        { key: 'contactPhone', header: 'Phone', pdf: false },
        { key: 'website', header: 'Website', pdf: false },
        { key: 'recordState', header: 'Record State', pdf: true, pdfWeight: 0.9 },
      ],
      rows: list.map((c) => {
        const uni = idx.uniById.get(c.universityId);
        const loc = idx.resolvedLocationByColId.get(c.id);
        const hostel = idx.hostelByColId.get(c.id);
        const activeOfferings = this.prisma.state.collegePrograms.filter(
          (cp) => cp.collegeId === c.id,
        ).length;

        return {
          name: c.name,
          universityName: uni?.name || 'Nepal University',
          province: loc?.provinceName || '',
          district: loc?.districtName || '',
          address: c.address || '',
          institutionType: c.institutionType || 'Affiliated',
          approvalStatus: c.approvalStatus,
          affiliationStatus: c.affiliationStatus,
          activeCourses: activeOfferings,
          hostelAvailable: hostel?.isAvailable ? 'Yes' : 'No',
          contactEmail: c.contactEmail || '',
          contactPhone: c.contactPhone || '',
          website: c.website || '',
          recordState: c.deletedAt ? 'Soft-Deleted' : 'Active',
        };
      }),
    };
  }

  private buildCoursesTable(scope: ResolvedScope, includeDeleted: boolean): ExportTable {
    if (scope.role === UserRole.COLLEGE) {
      return this.buildOfferingsTable(scope, false);
    }

    const idx = this.prisma.getCatalogIndex();
    const programs = this.prisma.state.programs.filter((p) => {
      if (scope.role === UserRole.UNIVERSITY) {
        return p.universityId === scope.university.id && !p.deletedAt;
      }
      return includeDeleted || !p.deletedAt;
    });

    const activeOfferingCountByProgramId = new Map<string, number>();
    for (const cp of this.prisma.state.collegePrograms) {
      const col = idx.collegeById.get(cp.collegeId);
      if (!col || col.deletedAt) continue;
      if (scope.role === UserRole.UNIVERSITY && col.universityId !== scope.university.id) continue;
      activeOfferingCountByProgramId.set(
        cp.programId,
        (activeOfferingCountByProgramId.get(cp.programId) || 0) + 1,
      );
    }

    if (scope.role === UserRole.UNIVERSITY) {
      return {
        sheetName: 'Courses & Programs',
        heading: 'University Courses & Programs',
        columns: [
          { key: 'name', header: 'Course Name', pdf: true, pdfWeight: 2.3 },
          { key: 'code', header: 'Code', pdf: true, pdfWeight: 0.9 },
          { key: 'levelName', header: 'Level', pdf: true, pdfWeight: 1.0 },
          { key: 'structureType', header: 'Structure', pdf: true, pdfWeight: 0.9 },
          { key: 'duration', header: 'Duration', pdf: true, pdfWeight: 1.0 },
          { key: 'credits', header: 'Credits', pdf: true, pdfWeight: 0.7 },
          { key: 'termsCount', header: 'Terms', pdf: true, pdfWeight: 0.7 },
          { key: 'subjectsCount', header: 'Subjects', pdf: true, pdfWeight: 0.7 },
          { key: 'offeringsCount', header: 'Colleges', pdf: true, pdfWeight: 0.8 },
          { key: 'baseEligibility', header: 'Eligibility', pdf: false },
          { key: 'createdAt', header: 'Created At', pdf: false },
        ],
        rows: programs.map((p) => {
          const level = idx.levelById.get(p.levelId);
          const terms = idx.termsByProgId.get(p.id) || [];
          const subjectsCount = terms.reduce(
            (sum, t) => sum + (idx.subjectsByTermId.get(t.id)?.length || 0),
            0,
          );
          return {
            name: p.name,
            code: p.code,
            levelName: level?.name || '',
            structureType: p.structureType,
            duration: `${p.durationYears} Yrs (${p.durationUnits} ${p.structureType === 'YEARLY' ? 'Yrs' : 'Sem'})`,
            credits: p.totalCreditHours,
            termsCount: terms.length,
            subjectsCount,
            offeringsCount: activeOfferingCountByProgramId.get(p.id) || 0,
            baseEligibility: p.baseEligibility || '',
            createdAt: p.createdAt.toISOString(),
          };
        }),
      };
    }

    return {
      sheetName: 'Courses & Programs',
      heading: 'Platform Courses & Programs',
      columns: [
        { key: 'name', header: 'Course Name', pdf: true, pdfWeight: 2.2 },
        { key: 'code', header: 'Code', pdf: true, pdfWeight: 0.8 },
        { key: 'levelName', header: 'Level', pdf: true, pdfWeight: 1.0 },
        { key: 'universityName', header: 'University', pdf: true, pdfWeight: 1.9 },
        { key: 'structureType', header: 'Structure', pdf: true, pdfWeight: 0.9 },
        { key: 'duration', header: 'Duration', pdf: true, pdfWeight: 1.0 },
        { key: 'credits', header: 'Credits', pdf: true, pdfWeight: 0.7 },
        { key: 'offeringsCount', header: 'Offerings', pdf: true, pdfWeight: 0.8 },
        { key: 'baseEligibility', header: 'Eligibility', pdf: false },
        { key: 'recordState', header: 'Record State', pdf: true, pdfWeight: 0.9 },
        { key: 'createdAt', header: 'Created At', pdf: false },
      ],
      rows: programs.map((p) => {
        const level = idx.levelById.get(p.levelId);
        const uni = idx.uniById.get(p.universityId);
        return {
          name: p.name,
          code: p.code,
          levelName: level?.name || '',
          universityName: uni?.name || 'Nepal University',
          structureType: p.structureType,
          duration: `${p.durationYears} Yrs`,
          credits: p.totalCreditHours,
          offeringsCount: activeOfferingCountByProgramId.get(p.id) || 0,
          baseEligibility: p.baseEligibility || '',
          recordState: p.deletedAt ? 'Soft-Deleted' : 'Active',
          createdAt: p.createdAt.toISOString(),
        };
      }),
    };
  }

  private buildOfferingsTable(scope: ResolvedScope, includeDeleted: boolean): ExportTable {
    const idx = this.prisma.getCatalogIndex();
    const offerings = this.prisma.state.collegePrograms.filter((cp) => {
      const col = idx.collegeById.get(cp.collegeId);
      const prog = idx.programById.get(cp.programId);
      if (!col || !prog) return false;
      if (scope.role === UserRole.COLLEGE) {
        return cp.collegeId === scope.college.id && !prog.deletedAt;
      }
      if (scope.role === UserRole.UNIVERSITY) {
        return col.universityId === scope.university.id && !col.deletedAt && !prog.deletedAt;
      }
      return includeDeleted || (!col.deletedAt && !prog.deletedAt);
    });

    return {
      sheetName: scope.role === UserRole.COLLEGE ? 'Courses & Fees' : 'Course Offerings',
      heading: scope.role === UserRole.COLLEGE ? 'College Courses & Fee Offerings' : 'College Course Offerings',
      columns: [
        { key: 'collegeName', header: 'College', pdf: true, pdfWeight: 2.0 },
        { key: 'universityName', header: 'University', pdf: false },
        { key: 'district', header: 'District', pdf: true, pdfWeight: 1.0 },
        { key: 'programName', header: 'Course Name', pdf: true, pdfWeight: 2.0 },
        { key: 'programCode', header: 'Code', pdf: true, pdfWeight: 0.7 },
        { key: 'levelName', header: 'Level', pdf: false },
        { key: 'structureType', header: 'Structure', pdf: false },
        { key: 'durationYears', header: 'Years', pdf: false },
        { key: 'seats', header: 'Seats', pdf: true, pdfWeight: 0.6 },
        { key: 'totalEstimatedFee', header: 'Total Fee (NPR)', pdf: true, pdfWeight: 1.1 },
        { key: 'admissionFee', header: 'Admission Fee (NPR)', pdf: false },
        { key: 'tuitionPerTerm', header: 'Tuition/Term (NPR)', pdf: false },
        { key: 'maxScholarshipPct', header: 'Max Sch %', pdf: true, pdfWeight: 0.8 },
        { key: 'scholarshipSeats', header: 'Sch Seats', pdf: false },
        { key: 'minGpa', header: 'Min GPA', pdf: false },
        { key: 'intakeMonths', header: 'Intakes', pdf: false },
        { key: 'status', header: 'Status', pdf: true, pdfWeight: 1.0 },
      ],
      rows: offerings.map((cp) => {
        const col = idx.collegeById.get(cp.collegeId);
        const prog = idx.programById.get(cp.programId);
        const uni = prog ? idx.uniById.get(prog.universityId) : undefined;
        const level = prog ? idx.levelById.get(prog.levelId) : undefined;
        const fee = idx.feeByCpId.get(cp.id);
        const schList = idx.schByCpId.get(cp.id) || [];
        const loc = idx.resolvedLocationByColId.get(cp.collegeId);
        const maxScholarshipPct = schList.reduce((max, s) => Math.max(max, s.percentage || 0), 0);
        const scholarshipSeats = schList.reduce((sum, s) => sum + (s.seatsCount || 0), 0);

        return {
          collegeName: col?.name || '',
          universityName: uni?.name || '',
          district: loc?.districtName || '',
          programName: prog?.name || '',
          programCode: prog?.code || '',
          levelName: level?.name || '',
          structureType: prog?.structureType || '',
          durationYears: prog?.durationYears ?? '',
          seats: cp.seats,
          totalEstimatedFee: fee?.totalEstimatedFee ?? 0,
          admissionFee: fee?.admissionFee ?? 0,
          tuitionPerTerm: fee?.tuitionPerTerm ?? 0,
          maxScholarshipPct,
          scholarshipSeats,
          minGpa: cp.minGpa ?? '',
          intakeMonths: (cp.intakeMonths || []).join('; '),
          status: cp.status,
        };
      }),
    };
  }

  private buildApplicationsTable(scope: ResolvedScope): ExportTable {
    const idx = this.prisma.getCatalogIndex();
    const applications = this.prisma.state.applications.filter((app) => {
      if (app.deletedAt) return false;
      const cp = idx.cpById.get(app.collegeProgramId);
      const col = cp ? idx.collegeById.get(cp.collegeId) : undefined;
      if (scope.role === UserRole.ADMIN) return true;
      if (scope.role === UserRole.UNIVERSITY) {
        return !!col && !col.deletedAt && col.universityId === scope.university.id;
      }
      return !!cp && cp.collegeId === scope.college.id;
    });

    return {
      sheetName: 'Applications',
      heading: 'Student Applications',
      columns: [
        { key: 'reference', header: 'Reference', pdf: true, pdfWeight: 0.9 },
        { key: 'fullName', header: 'Applicant Name', pdf: true, pdfWeight: 1.7 },
        { key: 'email', header: 'Email', pdf: true, pdfWeight: 1.7 },
        { key: 'phone', header: 'Phone', pdf: false },
        { key: 'collegeName', header: 'College', pdf: true, pdfWeight: 1.8 },
        { key: 'universityName', header: 'University', pdf: false },
        { key: 'programName', header: 'Course', pdf: true, pdfWeight: 1.6 },
        { key: 'preferredIntake', header: 'Intake', pdf: false },
        { key: 'gpaOrPercentage', header: 'GPA/Score', pdf: true, pdfWeight: 0.8 },
        { key: 'status', header: 'Status', pdf: true, pdfWeight: 1.0 },
        { key: 'scholarshipPercentage', header: 'Sch %', pdf: false },
        { key: 'feeWaiverAmount', header: 'Fee Waiver (NPR)', pdf: false },
        { key: 'rejectionRemarks', header: 'Rejection Remarks', pdf: false },
        { key: 'createdAt', header: 'Submitted', pdf: true, pdfWeight: 1.1 },
      ],
      rows: applications.map((a) => {
        const cp = idx.cpById.get(a.collegeProgramId);
        const col = cp ? idx.collegeById.get(cp.collegeId) : undefined;
        const prog = cp ? idx.programById.get(cp.programId) : undefined;
        const uni = col ? idx.uniById.get(col.universityId) : undefined;
        return {
          reference: a.id.slice(0, 8),
          fullName: a.fullName,
          email: a.email,
          phone: a.phone,
          collegeName: col?.name || '',
          universityName: uni?.name || '',
          programName: prog?.name || '',
          preferredIntake: a.preferredIntake,
          gpaOrPercentage: a.gpaOrPercentage,
          status: a.status,
          scholarshipPercentage: a.award?.scholarshipPct ?? 0,
          feeWaiverAmount: a.award?.feeWaiver ?? 0,
          rejectionRemarks: a.rejectionRemarks || '',
          createdAt: a.createdAt.toISOString().slice(0, 10),
        };
      }),
    };
  }

  private buildUsersTable(includeDeleted: boolean): ExportTable {
    const users = this.prisma.state.users.filter((u) => includeDeleted || !u.deletedAt);
    return {
      sheetName: 'Users',
      heading: 'Platform Accounts',
      columns: [
        { key: 'fullName', header: 'Full Name', pdf: true, pdfWeight: 1.8 },
        { key: 'email', header: 'Email', pdf: true, pdfWeight: 2.2 },
        { key: 'phone', header: 'Phone', pdf: true, pdfWeight: 1.2 },
        { key: 'role', header: 'Role', pdf: true, pdfWeight: 1.0 },
        { key: 'status', header: 'Status', pdf: true, pdfWeight: 1.0 },
        { key: 'recordState', header: 'Record State', pdf: true, pdfWeight: 1.0 },
        { key: 'createdAt', header: 'Created', pdf: true, pdfWeight: 1.1 },
      ],
      rows: users.map((u) => ({
        fullName: u.fullName,
        email: u.email,
        phone: u.phone || '',
        role: u.role,
        status: u.status,
        recordState: u.deletedAt ? 'Soft-Deleted' : 'Active',
        createdAt: u.createdAt.toISOString().slice(0, 10),
      })),
    };
  }

  private escapeCsvCell(value: CellPrimitive): string {
    if (value === null || value === undefined) return '';
    let str = String(value);
    // Neutralize spreadsheet formula triggers while leaving +977-style phone numbers intact
    if (/^[=@\t\r]/.test(str) || /^[+-][A-Za-z=(]/.test(str)) {
      str = `'${str}`;
    }
    const escaped = str.replace(/"/g, '""');
    return /[,"\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
  }

  private serializeCsv(tables: ExportTable[]): string {
    const blocks = tables.map((table) => {
      const headerLine = table.columns.map((c) => this.escapeCsvCell(c.header)).join(',');
      const dataLines = table.rows.map((row) =>
        table.columns.map((c) => this.escapeCsvCell(row[c.key])).join(','),
      );
      const sectionLines = [headerLine, ...dataLines];
      if (tables.length > 1) {
        return [`# ${table.heading} (${table.rows.length} records)`, ...sectionLines].join('\r\n');
      }
      return sectionLines.join('\r\n');
    });

    return blocks.join('\r\n\r\n');
  }

  private toExcelSheetName(raw: string, usedNames: Set<string>): string {
    const cleaned = raw.replace(/[\\/*?:[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'Sheet';
    let candidate = cleaned.slice(0, 31);
    let idx = 2;
    while (usedNames.has(candidate)) {
      const suffix = ` (${idx++})`;
      candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    }
    usedNames.add(candidate);
    return candidate;
  }

  private serializeXlsx(
    title: string,
    subtitle: string,
    metaLines: string[],
    tables: ExportTable[],
  ): Buffer {
    const wb = XLSX.utils.book_new();
    const usedSheetNames = new Set<string>();

    const summaryRows: CellPrimitive[][] = [
      ['CollegeNepal Data Export'],
      [title],
      [subtitle],
      ...metaLines.map((m) => [m]),
      [],
      ['Dataset / Sheet', 'Records'],
      ...tables.map((t) => [t.heading, t.rows.length]),
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
    summarySheet['!cols'] = [{ wch: 44 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, this.toExcelSheetName('Summary', usedSheetNames));

    for (const table of tables) {
      const aoa: CellPrimitive[][] = [
        table.columns.map((c) => c.header),
        ...table.rows.map((row) => table.columns.map((c) => row[c.key] ?? '')),
      ];
      const sheet = XLSX.utils.aoa_to_sheet(aoa);
      sheet['!cols'] = table.columns.map((col, colIdx) => {
        let maxLen = col.header.length + 2;
        for (const row of table.rows) {
          const val = row[col.key];
          const len = val === null || val === undefined ? 0 : String(val).length;
          if (len + 2 > maxLen) maxLen = len + 2;
        }
        void colIdx;
        return { wch: Math.min(42, Math.max(12, maxLen)) };
      });
      XLSX.utils.book_append_sheet(
        wb,
        sheet,
        this.toExcelSheetName(table.sheetName, usedSheetNames),
      );
    }

    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  private serializePdf(
    title: string,
    subtitle: string,
    metaLines: string[],
    tables: ExportTable[],
  ): Buffer {
    const pdfSections: PdfTableSection[] = tables.map((table) => {
      const pdfColumns = table.columns.filter((c) => c.pdf !== false);
      const selectedCols = pdfColumns.length > 0 ? pdfColumns : table.columns.slice(0, 7);
      return {
        heading: table.heading,
        subtitle: `${table.rows.length} record${table.rows.length === 1 ? '' : 's'}`,
        columns: selectedCols.map((c) => ({
          header: c.header,
          weight: c.pdfWeight ?? 1,
        })),
        rows: table.rows.map((row) =>
          selectedCols.map((c) => {
            const val = row[c.key];
            return val === null || val === undefined ? '' : String(val);
          }),
        ),
      };
    });

    return buildTablePdfBuffer({
      title,
      subtitle,
      metaLines,
      tables: pdfSections,
    });
  }

  private getSigningSecret(): string {
    return process.env.SIGNED_URL_SECRET || 'cn_dev_signed_url_secret_32_bytes_min';
  }

  private signPayload(encodedPayload: string): string {
    return createHmac('sha256', this.getSigningSecret())
      .update(encodedPayload)
      .digest('base64url');
  }

  createSignedDownloadToken(
    actor: AuthenticatedUser,
    rawDataset: string,
    rawFormat?: string,
    rawIncludeDeleted?: string,
  ): { token: string; downloadPath: string; filename: string; expiresInSeconds: number } {
    const { filename } = this.exportDataset(actor, rawDataset, rawFormat, rawIncludeDeleted);
    const expiresInSeconds = 120;
    const payload = {
      sub: actor.sub,
      email: actor.email,
      role: actor.role,
      universityId: actor.universityId ?? null,
      collegeId: actor.collegeId ?? null,
      dataset: rawDataset,
      format: rawFormat || 'csv',
      includeDeleted: rawIncludeDeleted || 'false',
      exp: Date.now() + expiresInSeconds * 1000,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
    const sig = this.signPayload(encoded);
    const token = `${encoded}.${sig}`;
    return {
      token,
      downloadPath: `/exports/download/${token}`,
      filename,
      expiresInSeconds,
    };
  }

  exportFromSignedToken(token: string) {
    const clean = String(token || '').trim();
    const parts = clean.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new UnauthorizedException('Invalid or expired export download link.');
    }
    const [encoded, providedSig] = parts;
    const expectedSig = this.signPayload(encoded);
    const providedBuf = Buffer.from(providedSig, 'utf-8');
    const expectedBuf = Buffer.from(expectedSig, 'utf-8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('Invalid or expired export download link.');
    }

    let parsed: any;
    try {
      parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    } catch {
      throw new UnauthorizedException('Invalid or expired export download link.');
    }

    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      throw new UnauthorizedException('Export download link has expired. Generate a new link.');
    }

    const reconstructedActor: AuthenticatedUser = {
      sub: String(parsed.sub || ''),
      email: String(parsed.email || ''),
      role: parsed.role as UserRole,
      universityId: parsed.universityId ?? null,
      collegeId: parsed.collegeId ?? null,
    };

    return this.exportDataset(
      reconstructedActor,
      String(parsed.dataset || ''),
      parsed.format ? String(parsed.format) : 'csv',
      parsed.includeDeleted ? String(parsed.includeDeleted) : 'false',
    );
  }
}

@ApiTags('Exports')
@Controller('exports')
@ApiBearerAuth()
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @Post('link')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY, UserRole.COLLEGE)
  @ApiOperation({
    summary: 'Create a short-lived signed export download link for mobile browsers',
  })
  createDownloadLink(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: { dataset?: string; format?: string; includeDeleted?: boolean },
  ) {
    return this.exportsService.createSignedDownloadToken(
      actor,
      String(body?.dataset || ''),
      body?.format,
      body?.includeDeleted ? 'true' : 'false',
    );
  }

  @Public()
  @Get('download/:token')
  @ApiOperation({ summary: 'Download a role-scoped CSV, XLSX, or PDF export using a signed token' })
  downloadWithToken(@Param('token') token: string, @Res() res: Response) {
    const { buffer, contentType, filename } = this.exportsService.exportFromSignedToken(token);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  }

  @Get(':dataset')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY, UserRole.COLLEGE)
  @ApiOperation({
    summary:
      'Export role-scoped courses, offerings, colleges, universities, applications, users, or all data in CSV, Excel (XLSX), or PDF',
  })
  @ApiQuery({ name: 'format', required: false, enum: ['csv', 'xlsx', 'pdf'] })
  @ApiQuery({ name: 'includeDeleted', required: false, type: Boolean })
  exportData(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('dataset') dataset: string,
    @Res() res: Response,
    @Query('format') format?: string,
    @Query('includeDeleted') includeDeleted?: string,
  ) {
    const { buffer, contentType, filename } = this.exportsService.exportDataset(
      actor,
      dataset,
      format,
      includeDeleted,
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  }
}

@Module({
  controllers: [ExportsController],
  providers: [ExportsService],
  exports: [ExportsService],
})
export class ExportsModule {}
