import { isExamPublisher } from './exam-publishers';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AffiliationStatus,
  ApprovalStatus,
  MAX_PAGINATION_LIMIT,
  UserRole,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../../common/decorators';
import { slugify } from '../../common/sanitize.util';

@Injectable()
export class UniversitiesService {
  constructor(private readonly prisma: PrismaService) {}

  private findDeletedOwnedUniversity(userId: string) {
    return this.prisma.state.universities.find((u) => u.userId === userId && !!u.deletedAt);
  }

  private getLatestRestoreRequest(universityId: string, deletedAt: Date | null) {
    return [...this.prisma.state.auditLogs]
      .filter(
        (log) =>
          log.action === 'UNIVERSITY_RESTORE_REQUEST' &&
          log.entityId === universityId &&
          (!deletedAt || log.createdAt >= deletedAt),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  }

  private assertUniversityOwnership(actor: AuthenticatedUser, universityId: string) {
    if (actor.role === UserRole.ADMIN) return;
    if (actor.role !== UserRole.UNIVERSITY) {
      throw new ForbiddenException(
        'Object-level authorization denied: You can only manage your own university profile.',
      );
    }
    const ownedDeleted = this.prisma.state.universities.find(
      (u) => u.userId === actor.sub && u.id === universityId && !!u.deletedAt,
    );
    if (ownedDeleted) {
      throw new ForbiddenException(
        'Your university account has been soft-deleted. Submit a restore and approval request to the administrator.',
      );
    }
    if (actor.universityId !== universityId) {
      throw new ForbiddenException(
        'Object-level authorization denied: You can only manage your own university profile.',
      );
    }
  }

  listPublic(query: {
    page?: number;
    limit?: number;
    q?: string;
    cityId?: string;
    city?: string;
    province?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    includePending?: boolean;
  }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));
    const q = query.q?.toLowerCase().trim();
    const cityFilter = query.city?.toLowerCase().trim();
    const provinceFilter = query.province?.toLowerCase().trim();

    const idx = this.prisma.getCatalogIndex();
    const cityById = idx.cityById;
    const districtById = idx.districtById;
    const provinceById = idx.provinceById;
    const progCounts = idx.progCountByUniId;
    const colCounts = idx.colCountByUniId;

    let items = this.prisma.state.universities.filter((u) => {
      if (u.deletedAt) return false;
      if (!query.includePending && u.approvalStatus !== ApprovalStatus.APPROVED) {
        return false;
      }
      if (query.cityId && u.cityId !== query.cityId) return false;

      const linkedCity = u.cityId ? cityById.get(u.cityId) : null;
      const linkedDistrict = linkedCity ? districtById.get(linkedCity.districtId) : null;
      const linkedProvince = linkedDistrict ? provinceById.get(linkedDistrict.provinceId) : null;
      const locationHay = `${u.address || ''} ${linkedCity?.name || ''} ${linkedProvince?.name || ''}`.toLowerCase();

      if (cityFilter && !locationHay.includes(cityFilter)) return false;
      if (provinceFilter && !locationHay.includes(provinceFilter)) return false;

      if (q) {
        const hay = `${u.name} ${u.description || ''} ${u.address || ''} ${linkedCity?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortOrder = query.sortOrder === 'desc' ? -1 : 1;
    items = items.sort((a, b) => {
      if (query.sortBy === 'establishedYear') {
        return ((a.establishedYear || 0) - (b.establishedYear || 0)) * sortOrder;
      }
      if (query.sortBy === 'collegeCount') {
        const diff = (colCounts.get(a.id) || 0) - (colCounts.get(b.id) || 0);
        if (diff !== 0) return diff * sortOrder;
      }
      if (query.sortBy === 'programCount') {
        const diff = (progCounts.get(a.id) || 0) - (progCounts.get(b.id) || 0);
        if (diff !== 0) return diff * sortOrder;
      }
      return a.name.localeCompare(b.name) * sortOrder;
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const data = items.slice((page - 1) * limit, page * limit).map((u) => ({
      ...u,
      cityName: u.cityId ? cityById.get(u.cityId)?.name || null : null,
      programCount: progCounts.get(u.id) || 0,
      collegeCount: colCounts.get(u.id) || 0,
    }));

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  getByIdOrSlug(idOrSlug: string, allowUnapproved = false) {
    const uni = this.prisma.state.universities.find(
      (u) => !u.deletedAt && (u.id === idOrSlug || u.slug === idOrSlug),
    );
    if (!uni || (!allowUnapproved && uni.approvalStatus !== ApprovalStatus.APPROVED)) {
      throw new NotFoundException('University not found');
    }

    const idx = this.prisma.getCatalogIndex();
    const levelById = idx.levelById;
    const cpCountByCollegeId = idx.cpCountByColId;

    const programs = this.prisma.state.programs
      .filter((p) => p.universityId === uni.id && !p.deletedAt)
      .map((p) => ({
        id: p.id,
        universityId: p.universityId,
        levelId: p.levelId,
        levelName: levelById.get(p.levelId)?.name || 'Bachelor',
        name: p.name,
        code: p.code,
        slug: p.slug,
        structureType: p.structureType,
        durationUnits: p.durationUnits,
        durationYears: p.durationYears,
        totalCreditHours: p.totalCreditHours,
        accreditationBody: p.accreditationBody ?? null,
        eligibleStreams: p.eligibleStreams ?? [],
      }));

    const colleges = this.prisma.state.colleges
      .filter(
        (c) =>
          c.universityId === uni.id &&
          !c.deletedAt &&
          c.approvalStatus === ApprovalStatus.APPROVED,
      )
      .map((c) => ({
        id: c.id,
        universityId: c.universityId,
        name: c.name,
        slug: c.slug,
        logoUrl: c.logoUrl,
        bannerUrl: c.bannerUrl,
        address: c.address,
        cityId: c.cityId,
        establishedYear: c.establishedYear,
        approvalStatus: c.approvalStatus,
        affiliationStatus: c.affiliationStatus,
        accreditations: c.accreditations ?? [],
        offeringCount: cpCountByCollegeId.get(c.id) || 0,
      }));

    return {
      ...this.enrichUniversity(uni),
      programs,
      affiliatedColleges: colleges,
    };
  }

  getMyUniversity(actor: AuthenticatedUser) {
    const active = actor.universityId
      ? this.prisma.state.universities.find((u) => u.id === actor.universityId && !u.deletedAt)
      : undefined;
    if (!active) {
      const del = this.findDeletedOwnedUniversity(actor.sub);
      if (del) {
        const req = this.getLatestRestoreRequest(del.id, del.deletedAt);
        let parsedReason: string | null = null;
        if (req?.metadata) {
          try {
            parsedReason = JSON.parse(req.metadata)?.reason || null;
          } catch {}
        }
        return {
          id: del.id,
          name: del.name,
          slug: del.slug,
          deletedAt: del.deletedAt,
          approvalStatus: del.approvalStatus,
          isSoftDeleted: true,
          canPublishExams: false,
          programs: [],
          affiliatedColleges: [],
          restoreRequested: Boolean(req),
          restoreRequestedAt: req?.createdAt || null,
          restoreRequestReason: parsedReason,
        };
      }
      throw new NotFoundException('No university profile linked to your account');
    }
    const profile = this.getByIdOrSlug(active.id, true);
    return { ...profile, canPublishExams: isExamPublisher(profile.id) && profile.approvalStatus === ApprovalStatus.APPROVED };
  }

  async submitRestoreRequest(actor: AuthenticatedUser, reason?: string) {
    const del = this.findDeletedOwnedUniversity(actor.sub);
    if (!del) {
      throw new BadRequestException('Your university account is not soft-deleted.');
    }
    const existing = this.getLatestRestoreRequest(del.id, del.deletedAt);
    if (existing) {
      return {
        requested: true,
        institutionId: del.id,
        institutionName: del.name,
        requestedAt: existing.createdAt,
        message: 'Your restore and approval request has already been submitted to the administrator.',
      };
    }

    const now = new Date();
    this.prisma.state.auditLogs.push({
      id: this.prisma.uuid(),
      actorId: actor.sub,
      actorRole: actor.role,
      action: 'UNIVERSITY_RESTORE_REQUEST',
      entityType: 'University',
      entityId: del.id,
      metadata: JSON.stringify({
        institutionName: del.name,
        email: actor.email,
        reason:
          reason?.trim() || 'Requesting administrator approval and account restoration.',
      }),
      ipAddress: null,
      createdAt: now,
    });
    this.prisma.persistToDisk();
    await this.prisma.flush();

    return {
      requested: true,
      institutionId: del.id,
      institutionName: del.name,
      requestedAt: now,
      message: 'Restore and approval request sent to the administrator.',
    };
  }

  createByAdmin(input: {
    name: string;
    description?: string;
    logoUrl?: string;
    bannerUrl?: string;
    website?: string;
    contactEmail?: string;
    contactPhone?: string;
    address?: string;
    cityId?: string;
    establishedYear?: number;
    approvalStatus?: ApprovalStatus;
  }) {
    const existing = this.prisma.state.universities.find(
      (u) => u.name.toLowerCase() === input.name.trim().toLowerCase() && !u.deletedAt,
    );
    if (existing) {
      throw new ConflictException(`University "${input.name}" already exists`);
    }

    const now = new Date();
    const id = this.prisma.uuid();
    const baseSlug = slugify(input.name);
    const slug = this.prisma.state.universities.some((u) => u.slug === baseSlug)
      ? `${baseSlug}-${id.slice(0, 6)}`
      : baseSlug;

    const uni = {
      id,
      userId: null,
      name: input.name.trim(),
      slug,
      description: input.description || null,
      logoUrl: input.logoUrl || null,
      bannerUrl: input.bannerUrl || null,
      website: input.website || null,
      contactEmail: input.contactEmail || null,
      contactPhone: input.contactPhone || null,
      address: input.address || null,
      cityId: input.cityId || null,
      establishedYear: input.establishedYear || null,
      approvalStatus: input.approvalStatus || ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.prisma.state.universities.push(uni);
    this.prisma.persistToDisk();
    return this.enrichUniversity(uni);
  }

  updateProfile(actor: AuthenticatedUser, universityId: string, input: any) {
    this.assertUniversityOwnership(actor, universityId);

    const uni = this.prisma.state.universities.find(
      (u) => u.id === universityId && !u.deletedAt,
    );
    if (!uni) {
      throw new NotFoundException('University not found');
    }

    if (actor.role !== UserRole.ADMIN && uni.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException(
        'Your university account is still PENDING administrator approval and cannot publish changes yet.',
      );
    }

    if (input.name && input.name !== uni.name) {
      const duplicate = this.prisma.state.universities.find(
        (u) =>
          u.id !== uni.id &&
          !u.deletedAt &&
          u.name.toLowerCase() === input.name.trim().toLowerCase(),
      );
      if (duplicate) {
        throw new ConflictException(`University "${input.name}" already exists`);
      }
      uni.name = input.name.trim();
    }

    if (input.description !== undefined) uni.description = input.description || null;
    if (input.logoUrl !== undefined) uni.logoUrl = input.logoUrl || null;
    if (input.bannerUrl !== undefined) uni.bannerUrl = input.bannerUrl || null;
    if (input.website !== undefined) uni.website = input.website || null;
    if (input.contactEmail !== undefined) uni.contactEmail = input.contactEmail || null;
    if (input.contactPhone !== undefined) uni.contactPhone = input.contactPhone || null;
    if (input.address !== undefined) uni.address = input.address || null;
    if (input.cityId !== undefined) uni.cityId = input.cityId || null;
    if (input.establishedYear !== undefined) uni.establishedYear = input.establishedYear || null;

    uni.updatedAt = new Date();
    this.prisma.persistToDisk();
    return this.enrichUniversity(uni);
  }

  listAffiliatedColleges(
    actor: AuthenticatedUser,
    universityId: string,
    query: { page?: number; limit?: number; q?: string; status?: string },
  ) {
    this.assertUniversityOwnership(actor, universityId);
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));
    const q = query.q?.toLowerCase().trim();

    const colleges = this.prisma.state.colleges.filter((c) => {
      if (c.deletedAt || c.universityId !== universityId) return false;
      if (query.status && c.affiliationStatus !== query.status) return false;
      if (q) {
        const hay = `${c.name || ''} ${c.address || ''} ${c.contactEmail || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = colleges.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      data: colleges.slice((page - 1) * limit, page * limit),
      meta: { page, limit, total, totalPages },
    };
  }

  updateCollegeAffiliationStatus(
    actor: AuthenticatedUser,
    universityId: string,
    collegeId: string,
    affiliationStatus: AffiliationStatus,
  ) {
    this.assertUniversityOwnership(actor, universityId);
    if (![AffiliationStatus.APPROVED, AffiliationStatus.REJECTED].includes(affiliationStatus)) {
      throw new BadRequestException('Affiliation status must be APPROVED or REJECTED');
    }

    const college = this.prisma.state.colleges.find((c) => c.id === collegeId && !c.deletedAt);
    if (!college) {
      throw new NotFoundException('College not found');
    }
    if (college.universityId !== universityId) {
      throw new ForbiddenException(
        'Cannot approve/reject affiliation for a college affiliated with another university',
      );
    }

    college.affiliationStatus = affiliationStatus;
    college.updatedAt = new Date();
    this.prisma.persistToDisk();
    return college;
  }

  private enrichUniversity(u: any) {
    const city = u.cityId ? this.prisma.state.cities.find((c) => c.id === u.cityId) : null;
    const programCount = this.prisma.state.programs.filter(
      (p) => p.universityId === u.id && !p.deletedAt,
    ).length;
    const collegeCount = this.prisma.state.colleges.filter(
      (c) =>
        c.universityId === u.id &&
        !c.deletedAt &&
        c.approvalStatus === ApprovalStatus.APPROVED,
    ).length;

    return {
      ...u,
      cityName: city?.name || null,
      programCount,
      collegeCount,
    };
  }
}

