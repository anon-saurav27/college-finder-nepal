import type {
  EvaluatedScholarshipTier,
  ScholarshipEstimate,
  ScholarshipEstimateInput,
  ScholarshipMeritTier,
} from '@collegenepal/shared';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  AffiliationStatus,
  ApprovalStatus,
  CollegeProgramStatus,
  CreateCollegeProgramInput,
  MAX_PAGINATION_LIMIT,
  matchesNepalDistrict,
  NEPAL_GEOGRAPHY_SEED,
  resolveNepalLocation,
  UpdateCollegeProfileInput,
  UserRole,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../../common/decorators';
import { slugify } from '../../common/sanitize.util';

@Injectable()
export class CollegesService {
  private locationsCache: { version: number; data: any } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  ensureGeographySeeded() {
    if (this.prisma.state.provinces.length > 0) return;

    for (const prov of NEPAL_GEOGRAPHY_SEED) {
      const provId = this.prisma.uuid();
      this.prisma.state.provinces.push({ id: provId, name: prov.name });

      for (const dist of prov.districts) {
        const distId = this.prisma.uuid();
        this.prisma.state.districts.push({
          id: distId,
          provinceId: provId,
          name: dist.name,
        });

        for (const cityName of dist.cities) {
          this.prisma.state.cities.push({
            id: this.prisma.uuid(),
            districtId: distId,
            name: cityName,
          });
        }
      }
    }
  }

  getLocationsHierarchy() {
    if (
      this.locationsCache &&
      this.locationsCache.version === this.prisma.stateVersion &&
      this.prisma.state.provinces.length > 0
    ) {
      return this.locationsCache.data;
    }

    this.ensureGeographySeeded();
    const districtsByProv = new Map<string, any[]>();
    for (const d of this.prisma.state.districts) {
      const list = districtsByProv.get(d.provinceId);
      if (list) list.push(d);
      else districtsByProv.set(d.provinceId, [d]);
    }
    const citiesByDist = new Map<string, any[]>();
    for (const c of this.prisma.state.cities) {
      const list = citiesByDist.get(c.districtId);
      if (list) list.push(c);
      else citiesByDist.set(c.districtId, [c]);
    }

    const data = this.prisma.state.provinces.map((prov) => ({
      ...prov,
      districts: (districtsByProv.get(prov.id) || []).map((dist) => ({
        ...dist,
        cities: citiesByDist.get(dist.id) || [],
      })),
    }));
    this.locationsCache = { version: this.prisma.stateVersion, data };
    return data;
  }

  private findDeletedOwnedCollege(userId: string) {
    return this.prisma.state.colleges.find((c) => c.userId === userId && !!c.deletedAt);
  }

  private getLatestCollegeRestoreRequest(collegeId: string, deletedAt: Date | null) {
    return [...this.prisma.state.auditLogs]
      .filter(
        (log) =>
          log.action === 'COLLEGE_RESTORE_REQUEST' &&
          log.entityId === collegeId &&
          (!deletedAt || log.createdAt >= deletedAt),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  }

  private assertCollegeOwnership(actor: AuthenticatedUser, collegeId: string) {
    if (actor.role === UserRole.ADMIN) return;
    if (actor.role !== UserRole.COLLEGE) {
      throw new ForbiddenException(
        'Object-level authorization denied: You can only manage your own college profile and offerings.',
      );
    }
    const ownedDeleted = this.prisma.state.colleges.find(
      (c) => c.userId === actor.sub && c.id === collegeId && !!c.deletedAt,
    );
    if (ownedDeleted) {
      throw new ForbiddenException(
        'Your college account has been soft-deleted. Submit a restore and approval request to the administrator.',
      );
    }
    if (actor.collegeId !== collegeId) {
      throw new ForbiddenException(
        'Object-level authorization denied: You can only manage your own college profile and offerings.',
      );
    }
  }

  private assertCollegeApprovedForPublishing(actor: AuthenticatedUser, collegeId: string) {
    if (actor.role === UserRole.ADMIN) return;
    const anyCollege = this.prisma.state.colleges.find((c) => c.id === collegeId);
    if (anyCollege?.deletedAt) {
      throw new ForbiddenException(
        'Your college account has been soft-deleted. Submit a restore and approval request to the administrator.',
      );
    }
    if (!anyCollege || anyCollege.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException(
        'Your college account is PENDING administrator approval and cannot publish changes yet.',
      );
    }
  }

  listPublic(query: {
    page?: number;
    limit?: number;
    q?: string;
    course?: string; level?: string; institutionType?: string; minFee?: number; maxFee?: number; maxBudget?: number;
    universityId?: string;
    provinceId?: string;
    districtId?: string;
    cityId?: string;
    province?: string;
    district?: string;
    city?: string;
    accreditation?: string;
    hostelAvailable?: boolean;
    scholarshipAvailable?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }, featuredSlugs: readonly string[] = []) {
    this.ensureGeographySeeded();
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));
    const q = query.q?.toLowerCase().trim();
    const provinceFilter = query.province?.toLowerCase().trim();
    const districtFilter = query.district?.toLowerCase().trim() || '';
    const cityFilter = query.city?.toLowerCase().trim();

    const idx = this.prisma.getCatalogIndex();
    const uniById = idx.uniById;
    const provById = idx.provinceById;
    const districtById = idx.districtById;
    const cityById = idx.cityById;
    const hostelByColId = idx.hostelByColId;

    const activeCpByColId = new Map<string, string[]>();
    for (const cp of this.prisma.state.collegePrograms) {
      if (cp.status === CollegeProgramStatus.ACTIVE && !idx.programById.get(cp.programId)?.deletedAt) {
        const list = activeCpByColId.get(cp.collegeId);
        if (list) list.push(cp.id);
        else activeCpByColId.set(cp.collegeId, [cp.id]);
      }
    }
    const schCpIds = idx.schCpIds;

    const course = query.course?.toLowerCase();
    if (query.minFee !== undefined && query.maxFee !== undefined && query.minFee > query.maxFee) {
      throw new BadRequestException('Minimum fee must be below the maximum');
    }
    let items = this.prisma.state.colleges.filter((c) => {
      if (c.deletedAt || c.approvalStatus !== ApprovalStatus.APPROVED) return false;
      if (query.institutionType && c.institutionType !== query.institutionType) return false;
      if (course || query.level || query.minFee !== undefined || query.maxFee !== undefined || query.maxBudget !== undefined) {
        const matches = activeCpByColId.get(c.id)?.some(id => {
          const cp = idx.cpById.get(id)!;
          const program = idx.programById.get(cp.programId);
          if (!program || program.deletedAt) return false;
          if (course && !`${program.name} ${program.code}`.toLowerCase().includes(course)) return false;
          if (query.level && idx.levelById.get(program.levelId)?.name !== query.level) return false;
          if (query.minFee !== undefined || query.maxFee !== undefined) {
            const fee = idx.feeByCpId.get(id);
            if (
              !fee?.verifiedSourceUrl ||
              fee.totalEstimatedFee < (query.minFee ?? 0) ||
              fee.totalEstimatedFee > (query.maxFee ?? Infinity)
            ) {
              return false;
            }
          }
          if (query.maxBudget !== undefined) {
            const fee = idx.feeByCpId.get(id);
            if (!fee || fee.totalEstimatedFee <= 0 || fee.totalEstimatedFee > Number(query.maxBudget)) {
              return false;
            }
          }
          return true;
        });
        if (!matches) return false;
      }
      if (query.universityId && c.universityId !== query.universityId) return false;
      if (query.provinceId && c.provinceId !== query.provinceId) return false;
      if (query.districtId && c.districtId !== query.districtId) return false;
      if (query.cityId && c.cityId !== query.cityId) return false;

      const loc = idx.resolvedLocationByColId.get(c.id) || {
        provinceName: '',
        districtName: '',
        cityName: '',
      };
      if (provinceFilter && !loc.provinceName.toLowerCase().includes(provinceFilter)) return false;
      if (districtFilter && !matchesNepalDistrict(loc, c.address, districtFilter)) return false;
      if (cityFilter && !`${loc.cityName} ${loc.districtName} ${c.address || ''}`.toLowerCase().includes(cityFilter)) {
        return false;
      }

      if (query.accreditation) {
        const needle = query.accreditation.toLowerCase().trim();
        const matchesAcc = (c.accreditations || []).some((a) =>
          a.toLowerCase().includes(needle),
        );
        if (!matchesAcc) return false;
      }

      if (query.hostelAvailable !== undefined) {
        const available = Boolean(hostelByColId.get(c.id)?.isAvailable);
        if (available !== Boolean(query.hostelAvailable)) return false;
      }

      if (query.scholarshipAvailable !== undefined) {
        const cpIds = activeCpByColId.get(c.id) || [];
        const hasScholarship = cpIds.some((id) => schCpIds.has(id));
        if (hasScholarship !== Boolean(query.scholarshipAvailable)) return false;
      }

      if (q) {
        const uni = uniById.get(c.universityId);
        const hay = `${c.name} ${c.description || ''} ${c.address || ''} ${loc.cityName} ${loc.districtName} ${uni?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const sortOrder = query.sortOrder === 'desc' ? -1 : 1;
    const featuredOrder = new Map(featuredSlugs.map((slug, index) => [slug, index]));
    items = items.sort((a, b) => {
      if (featuredOrder.size) {
        const rank = (featuredOrder.get(a.slug) ?? featuredOrder.size) - (featuredOrder.get(b.slug) ?? featuredOrder.size);
        if (rank) return rank;
      }
      if (query.sortBy === 'createdAt') return (a.createdAt.getTime() - b.createdAt.getTime()) * sortOrder || a.id.localeCompare(b.id);
      if (query.sortBy === 'establishedYear') {
        return ((a.establishedYear || 0) - (b.establishedYear || 0)) * sortOrder;
      }
      if (query.sortBy === 'offeringCount') {
        const diff =
          (activeCpByColId.get(a.id)?.length || 0) -
          (activeCpByColId.get(b.id)?.length || 0);
        if (diff !== 0) return diff * sortOrder;
      }
      return a.name.localeCompare(b.name) * sortOrder;
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const pageColleges = items.slice((page - 1) * limit, page * limit);
    const pageColIds = new Set(pageColleges.map((c) => c.id));

    const progById = idx.programById;
    const levelById = idx.levelById;
    const feeByCpId = idx.feeByCpId;

    const allCpByColId = new Map<string, any[]>();
    for (const cp of this.prisma.state.collegePrograms) {
      if (!pageColIds.has(cp.collegeId) || cp.status !== CollegeProgramStatus.ACTIVE || idx.programById.get(cp.programId)?.deletedAt) continue;
      const list = allCpByColId.get(cp.collegeId);
      if (list) list.push(cp);
      else allCpByColId.set(cp.collegeId, [cp]);
    }
    const imagesByColId = new Map<string, any[]>();
    for (const img of this.prisma.state.images) {
      if (!pageColIds.has(img.collegeId)) continue;
      const list = imagesByColId.get(img.collegeId);
      if (list) list.push(img);
      else imagesByColId.set(img.collegeId, [img]);
    }
    const reviewsByColId = new Map<string, any[]>();
    for (const rev of this.prisma.state.collegeReviews) {
      if (!pageColIds.has(rev.collegeId) || rev.isHidden) continue;
      const list = reviewsByColId.get(rev.collegeId);
      if (list) list.push(rev);
      else reviewsByColId.set(rev.collegeId, [rev]);
    }

    const lookups = {
      uniById,
      provById,
      districtById,
      cityById,
      resolvedLocationByColId: idx.resolvedLocationByColId,
      hostelByColId,
      allCpByColId,
      imagesByColId,
      reviewsByColId,
      progById,
      levelById,
      feeByCpId,
      schCpIds,
    };

    const data = pageColleges.map((c) => this.enrichCollege(c, false, lookups));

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

  listForMap(query: {
    q?: string;
    province?: string;
    accreditation?: string;
    hostelAvailable?: string | boolean;
  }) {
    this.ensureGeographySeeded();
    const q = query.q?.toLowerCase().trim();
    const provFilter = query.province?.toLowerCase().trim();
    const accFilter = query.accreditation?.toLowerCase().trim();
    const hostelOnly = query.hostelAvailable === true || query.hostelAvailable === 'true';

    const idx = this.prisma.getCatalogIndex();
    const uniById = idx.uniById;
    const hostelByColId = idx.hostelByColId;
    const cpCounts = idx.cpCountByColId;

    const pins: any[] = [];
    for (const c of this.prisma.state.colleges) {
      if (c.deletedAt || c.approvalStatus !== ApprovalStatus.APPROVED) continue;
      if (typeof c.latitude !== 'number' || typeof c.longitude !== 'number') continue;

      const loc = idx.resolvedLocationByColId.get(c.id);
      const provinceName = loc?.provinceName || '';
      const cityName = loc?.cityName || '';
      const universityName = uniById.get(c.universityId)?.name || 'Affiliated University';
      const hasHostel = Boolean(hostelByColId.get(c.id)?.isAvailable);
      const accs = Array.isArray(c.accreditations) && c.accreditations.length > 0 ? c.accreditations : [];

      if (provFilter && !provinceName.toLowerCase().includes(provFilter)) continue;
      if (hostelOnly && !hasHostel) continue;
      if (accFilter && !accs.some((a) => a.toLowerCase().includes(accFilter))) continue;
      if (q) {
        const hay = `${c.name} ${c.address || ''} ${cityName} ${universityName}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      pins.push({
        id: c.id,
        name: c.name,
        slug: c.slug,
        address: c.address || cityName,
        provinceName,
        cityName,
        universityName,
        latitude: c.latitude,
        longitude: c.longitude,
        offeringCount: cpCounts.get(c.id) || 0,
        accreditations: accs,
        hasHostel,
      });
    }

    pins.sort((a, b) => b.offeringCount - a.offeringCount || a.name.localeCompare(b.name));
    const sliced = pins.slice(0, 500);

    return { data: sliced, total: sliced.length, totalMatched: pins.length };
  }

  compareColleges(slugs: string[]) {
    const ids = [...new Set(slugs)];
    if (ids.length < 2 || ids.length > 4) throw new BadRequestException('Choose two to four distinct colleges');
    const idx = this.prisma.getCatalogIndex();
    return ids.map(slug => {
      const c = this.prisma.state.colleges.find(row => row.slug === slug && !row.deletedAt && row.approvalStatus === ApprovalStatus.APPROVED);
      if (!c) throw new NotFoundException('A selected college is no longer listed');
      const loc = idx.resolvedLocationByColId.get(c.id);
      const hostel = idx.hostelByColId.get(c.id) || null;
      const activeCps = this.prisma.state.collegePrograms.filter(
        (cp) => cp.collegeId === c.id && cp.status === CollegeProgramStatus.ACTIVE,
      );
      let maxScholarshipPct = 0;
      const estFees: number[] = [];
      let totalSeats = 0;
      const offerings = activeCps.flatMap((cp) => {
        const p = idx.programById.get(cp.programId);
        if (!p || p.deletedAt) return [];
        const fee = idx.feeByCpId.get(cp.id);
        const schList = idx.schByCpId.get(cp.id) || [];
        for (const s of schList) {
          if (Number(s.percentage || 0) > maxScholarshipPct) {
            maxScholarshipPct = Number(s.percentage || 0);
          }
        }
        const totalFeeVal = Number(fee?.totalEstimatedFee ?? 0);
        if (totalFeeVal > 0) estFees.push(totalFeeVal);
        totalSeats += Number(cp.seats || 0);
        return [{
          name: p.name,
          duration: p.durationYears,
          admission: cp.admissionRequirements || cp.eligibility || p.baseEligibility,
          fee: fee?.verifiedSourceUrl ? fee.totalEstimatedFee : null,
          estimatedFee: fee?.totalEstimatedFee ?? null,
          seats: cp.seats,
          source: fee?.verifiedSourceUrl || null,
          scholarships: schList.map((s) => s.title),
        }];
      });
      const visibleReviews = this.prisma.state.collegeReviews.filter(
        (r: any) => r.collegeId === c.id && !r.isHidden,
      );
      const reviewCount = visibleReviews.length;
      const ratingAverage =
        reviewCount > 0
          ? Number(
              (
                visibleReviews.reduce((acc: number, r: any) => acc + Number(r.overallRating || 0), 0) /
                reviewCount
              ).toFixed(1),
            )
          : 0;
      return {
        id: c.id,
        slug: c.slug,
        name: c.name,
        location: c.address || loc?.cityName,
        districtName: loc?.districtName || '',
        provinceName: loc?.provinceName || '',
        university: idx.uniById.get(c.universityId)?.name,
        institutionType: c.institutionType,
        establishedYear: c.establishedYear ?? null,
        contactPhone: c.contactPhone || null,
        contactEmail: c.contactEmail || null,
        website: c.website || null,
        accreditations: Array.isArray(c.accreditations) ? c.accreditations : [],
        facilities: c.facilities,
        hostel: hostel
          ? {
              isAvailable: hostel.isAvailable,
              boysAvailable: hostel.boysAvailable,
              girlsAvailable: hostel.girlsAvailable,
              monthlyFee: hostel.monthlyFee,
              capacity: hostel.capacity,
            }
          : null,
        offeringCount: offerings.length,
        totalSeats,
        minEstimatedFee: estFees.length > 0 ? Math.min(...estFees) : null,
        maxEstimatedFee: estFees.length > 0 ? Math.max(...estFees) : null,
        maxScholarshipPct,
        reviewCount,
        ratingAverage,
        offerings,
      };
    });
  }

  getByIdOrSlug(idOrSlug: string, allowUnapproved = false, includeSyllabus = true) {
    const college = this.prisma.state.colleges.find(
      (c) => !c.deletedAt && (c.id === idOrSlug || c.slug === idOrSlug),
    );
    if (!college || (!allowUnapproved && college.approvalStatus !== ApprovalStatus.APPROVED)) {
      throw new NotFoundException('College not found');
    }

    return this.enrichCollege(college, true, undefined, !allowUnapproved, includeSyllabus);
  }

  getMyCollege(actor: AuthenticatedUser) {
    const active = actor.collegeId
      ? this.prisma.state.colleges.find((c) => c.id === actor.collegeId && !c.deletedAt)
      : undefined;
    if (!active) {
      const del = this.findDeletedOwnedCollege(actor.sub);
      if (del) {
        const req = this.getLatestCollegeRestoreRequest(del.id, del.deletedAt);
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
          affiliationStatus: del.affiliationStatus,
          isSoftDeleted: true,
          offerings: [],
          galleryImages: [],
          restoreRequested: Boolean(req),
          restoreRequestedAt: req?.createdAt || null,
          restoreRequestReason: parsedReason,
        };
      }
      throw new NotFoundException('No college profile linked to your account');
    }
    return this.getByIdOrSlug(active.id, true);
  }

  async submitRestoreRequest(actor: AuthenticatedUser, reason?: string) {
    const del = this.findDeletedOwnedCollege(actor.sub);
    if (!del) {
      throw new BadRequestException('Your college account is not soft-deleted.');
    }
    const existing = this.getLatestCollegeRestoreRequest(del.id, del.deletedAt);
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
      action: 'COLLEGE_RESTORE_REQUEST',
      entityType: 'College',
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
    universityId: string;
    institutionType?: string | null;
    description?: string;
    address?: string;
    provinceId?: string;
    districtId?: string;
    cityId?: string;
    latitude?: number;
    longitude?: number;
    contactEmail?: string;
    contactPhone?: string;
    website?: string;
    establishedYear?: number;
    facilities?: string[];
    approvalStatus?: ApprovalStatus;
    affiliationStatus?: AffiliationStatus;
  }) {
    if (!input.universityId) {
      throw new BadRequestException('universityId is required for every college');
    }
    const uni = this.prisma.state.universities.find(
      (u) => u.id === input.universityId && !u.deletedAt,
    );
    if (!uni) {
      throw new NotFoundException('Affiliated university not found');
    }

    const now = new Date();
    const id = this.prisma.uuid();
    const baseSlug = slugify(input.name);
    const slug = this.prisma.state.colleges.some((c) => c.slug === baseSlug)
      ? `${baseSlug}-${id.slice(0, 6)}`
      : baseSlug;

    const college = {
      id,
      userId: null,
      universityId: input.universityId,
      name: input.name.trim(),
      slug,
      institutionType: input.institutionType || null,
      description: input.description || null,
      logoUrl: null,
      bannerUrl: null,
      address: input.address || null,
      provinceId: input.provinceId || null,
      districtId: input.districtId || null,
      cityId: input.cityId || null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      contactEmail: input.contactEmail || null,
      contactPhone: input.contactPhone || null,
      website: input.website || null,
      establishedYear: input.establishedYear || null,
      facilities: input.facilities || [],
      accreditations: (input as any).accreditations || [],
      approvalStatus: input.approvalStatus || ApprovalStatus.APPROVED,
      affiliationStatus: input.affiliationStatus || AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.prisma.state.colleges.push(college);
    this.prisma.persistToDisk();
    return this.enrichCollege(college, true);
  }

  updateProfile(
    actor: AuthenticatedUser,
    collegeId: string,
    input: UpdateCollegeProfileInput & { universityId?: string },
  ) {
    this.assertCollegeOwnership(actor, collegeId);
    this.assertCollegeApprovedForPublishing(actor, collegeId);

    const college = this.prisma.state.colleges.find(
      (c) => c.id === collegeId && !c.deletedAt,
    );
    if (!college) throw new NotFoundException('College not found');

    // Enforce immutability of universityId except by Admin
    if (
      (input as any).universityId &&
      (input as any).universityId !== college.universityId
    ) {
      if (actor.role !== UserRole.ADMIN) {
        throw new ForbiddenException(
          'IMMUTABLE_AFFILIATION: Affiliated university cannot be changed except by an Administrator.',
        );
      }
      this.prisma.enforceCollegeUniversityImmutableTrigger(
        college.id,
        (input as any).universityId,
        true,
      );
      college.universityId = (input as any).universityId;
    }

    if (input.institutionType !== undefined) college.institutionType = input.institutionType;
    if (input.name !== undefined) college.name = input.name.trim();
    if (input.description !== undefined) college.description = input.description || null;
    if (input.logoUrl !== undefined) college.logoUrl = input.logoUrl || null;
    if (input.bannerUrl !== undefined) college.bannerUrl = input.bannerUrl || null;
    if (input.address !== undefined) college.address = input.address || null;
    if (input.provinceId !== undefined) college.provinceId = input.provinceId || null;
    if (input.districtId !== undefined) college.districtId = input.districtId || null;
    if (input.cityId !== undefined) college.cityId = input.cityId || null;
    if (input.latitude !== undefined) college.latitude = input.latitude ?? null;
    if (input.longitude !== undefined) college.longitude = input.longitude ?? null;
    if (input.contactEmail !== undefined) college.contactEmail = input.contactEmail || null;
    if (input.contactPhone !== undefined) college.contactPhone = input.contactPhone || null;
    if (input.website !== undefined) college.website = input.website || null;
    if (input.establishedYear !== undefined) {
      college.establishedYear = input.establishedYear ?? null;
    }
    if (input.facilities !== undefined) college.facilities = input.facilities;
    if (input.accreditations !== undefined) college.accreditations = input.accreditations;

    if (input.hostel) {
      const existingHostel = this.prisma.state.hostels.find(
        (h) => h.collegeId === college.id,
      );
      if (existingHostel) {
        existingHostel.isAvailable = input.hostel.isAvailable;
        existingHostel.boysAvailable = input.hostel.boysAvailable;
        existingHostel.girlsAvailable = input.hostel.girlsAvailable;
        existingHostel.capacity = input.hostel.capacity ?? null;
        existingHostel.monthlyFee = input.hostel.monthlyFee ?? null;
        existingHostel.facilities = input.hostel.facilities || [];
        existingHostel.description = input.hostel.description ?? null;
      } else {
        this.prisma.state.hostels.push({
          id: this.prisma.uuid(),
          collegeId: college.id,
          isAvailable: input.hostel.isAvailable,
          boysAvailable: input.hostel.boysAvailable,
          girlsAvailable: input.hostel.girlsAvailable,
          capacity: input.hostel.capacity ?? null,
          monthlyFee: input.hostel.monthlyFee ?? null,
          facilities: input.hostel.facilities || [],
          description: input.hostel.description ?? null,
        });
      }
    }

    if (input.faqs) {
      this.prisma.state.collegeFaqs = this.prisma.state.collegeFaqs.filter(
        (f) => f.collegeId !== college.id,
      );
      input.faqs.forEach((f, idx) => {
        this.prisma.state.collegeFaqs.push({
          id: this.prisma.uuid(),
          collegeId: college.id,
          question: f.question,
          answer: f.answer,
          sortOrder: idx,
        });
      });
    }

    college.updatedAt = new Date();
    this.prisma.persistToDisk();

    return this.enrichCollege(college, true);
  }

  addGalleryImage(
    actor: AuthenticatedUser,
    collegeId: string,
    payload: { url: string; caption?: string; sortOrder?: number },
  ) {
    this.assertCollegeOwnership(actor, collegeId);
    this.assertCollegeApprovedForPublishing(actor, collegeId);
    const college = this.prisma.state.colleges.find(
      (c) => c.id === collegeId && !c.deletedAt,
    );
    if (!college) throw new NotFoundException('College not found');

    const img = {
      id: this.prisma.uuid(),
      collegeId: college.id,
      url: payload.url,
      caption: payload.caption || null,
      sortOrder: payload.sortOrder ?? 0,
      createdAt: new Date(),
    };
    this.prisma.state.images.push(img);
    this.prisma.persistToDisk();
    return img;
  }

  /**
   * Lists the programs offered by the college's affiliated university so the college can select from them.
   */
  listEligibleUniversityPrograms(actor: AuthenticatedUser, collegeId: string) {
    this.assertCollegeOwnership(actor, collegeId);
    const college = this.prisma.state.colleges.find(
      (c) => c.id === collegeId && !c.deletedAt,
    );
    if (!college) throw new NotFoundException('College not found');

    return this.prisma.state.programs.filter(
      (p) => p.universityId === college.universityId && !p.deletedAt,
    );
  }

  /**
   * CORE DOMAIN RULE:
   * A College can ONLY select programs offered by its own affiliated university.
   * Reject any attempt to select another university's program with 422 / 403 + DB trigger check.
   */
  createCollegeProgramOffering(
    actor: AuthenticatedUser,
    collegeId: string,
    input: CreateCollegeProgramInput,
  ) {
    this.assertCollegeOwnership(actor, collegeId);
    this.assertCollegeApprovedForPublishing(actor, collegeId);

    const college = this.prisma.state.colleges.find(
      (c) => c.id === collegeId && !c.deletedAt,
    );
    if (!college) throw new NotFoundException('College not found');

    const program = this.prisma.state.programs.find(
      (p) => p.id === input.programId && !p.deletedAt,
    );
    if (!program) throw new NotFoundException('University program not found');

    // Service-level domain check: College.universityId MUST equal Program.universityId
    if (program.universityId !== college.universityId) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        error: 'Affiliation Rule Violation',
        code: 'AFFILIATION_PROGRAM_MISMATCH',
        message: `College "${college.name}" is affiliated with universityId=${college.universityId} and cannot offer program "${program.name}" belonging to universityId=${program.universityId}.`,
      });
    }

    // Also run the DB-level trigger check
    this.prisma.enforceCollegeProgramAffiliationTrigger(college.id, program.id);

    const duplicate = this.prisma.state.collegePrograms.find(
      (cp) => cp.collegeId === college.id && cp.programId === program.id,
    );
    if (duplicate) {
      throw new ConflictException(
        'This college already has an offering configured for this program',
      );
    }

    const now = new Date();
    const cpId = this.prisma.uuid();
    const cp = {
      id: cpId,
      collegeId: college.id,
      programId: program.id,
      seats: input.seats ?? 48,
      intakeMonths: input.intakeMonths || ['September'],
      eligibility: input.eligibility || program.baseEligibility || null,
      minGpa: input.minGpa ?? null,
      entranceExam: input.entranceExam ?? null,
      requiredDocuments: input.requiredDocuments || [
        'Citizenship / National ID',
        'Academic Transcripts & Marksheets',
        'Character Certificate',
        'Passport Size Photograph',
      ],
      admissionRequirements: input.admissionRequirements || null,
      careerProspects: input.careerProspects || program.careerProspects || null,
      durationNotes: input.durationNotes || null,
      applicationDeadline: input.applicationDeadline
        ? new Date(input.applicationDeadline)
        : null,
      status: input.status || CollegeProgramStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
    };

    this.prisma.state.collegePrograms.push(cp);

    if (input.feeStructure) {
      this.prisma.state.feeStructures.push({
        id: this.prisma.uuid(),
        collegeProgramId: cp.id,
        verifiedSourceUrl: input.feeStructure.verifiedSourceUrl || null,
        admissionFee: Number(input.feeStructure.admissionFee),
        tuitionPerTerm: Number(input.feeStructure.tuitionPerTerm),
        totalEstimatedFee: Number(input.feeStructure.totalEstimatedFee),
        otherFees: Number(input.feeStructure.otherFees || 0),
        currency: input.feeStructure.currency || 'NPR',
        notes: input.feeStructure.notes || null,
      });
    }

    if (Array.isArray(input.scholarships)) {
      for (const sch of input.scholarships) {
        this.prisma.state.scholarships.push({
          id: this.prisma.uuid(),
          collegeProgramId: cp.id,
          title: sch.title,
          type: sch.type,
          criteria: sch.criteria,
          percentage: Number(sch.percentage),
          seatsCount: sch.seatsCount != null ? Number(sch.seatsCount) : null,
          minGpa: sch.minGpa != null ? Number(sch.minGpa) : null,
          meritTier:
            sch.meritTier && sch.meritTier !== 'any' ? sch.meritTier : (sch.meritTier ?? null),
          deadline: sch.deadline ? new Date(sch.deadline) : null,
        });
      }
    }

    this.prisma.persistToDisk();
    return this.getCollegeProgramDetail(cp.id);
  }

  updateCollegeProgramOffering(
    actor: AuthenticatedUser,
    collegeId: string,
    collegeProgramId: string,
    input: any,
  ) {
    this.assertCollegeOwnership(actor, collegeId);
    this.assertCollegeApprovedForPublishing(actor, collegeId);

    const cp = this.prisma.state.collegePrograms.find(
      (item) => item.id === collegeProgramId && item.collegeId === collegeId,
    );
    if (!cp) {
      throw new NotFoundException('College program offering not found for this college');
    }

    if (input.seats !== undefined) cp.seats = Number(input.seats);
    if (input.intakeMonths !== undefined) cp.intakeMonths = input.intakeMonths;
    if (input.eligibility !== undefined) cp.eligibility = input.eligibility || null;
    if (input.minGpa !== undefined) cp.minGpa = input.minGpa ?? null;
    if (input.entranceExam !== undefined) cp.entranceExam = input.entranceExam ?? null;
    if (input.requiredDocuments !== undefined) {
      cp.requiredDocuments = input.requiredDocuments;
    }
    if (input.admissionRequirements !== undefined) {
      cp.admissionRequirements = input.admissionRequirements || null;
    }
    if (input.careerProspects !== undefined) {
      cp.careerProspects = input.careerProspects || null;
    }
    if (input.durationNotes !== undefined) {
      cp.durationNotes = input.durationNotes || null;
    }
    if (input.applicationDeadline !== undefined) {
      cp.applicationDeadline = input.applicationDeadline
        ? new Date(input.applicationDeadline)
        : null;
    }
    if (input.status !== undefined) cp.status = input.status;

    if (input.feeStructure) {
      const existingFee = this.prisma.state.feeStructures.find(
        (f) => f.collegeProgramId === cp.id,
      );
      if (existingFee) {
        existingFee.admissionFee = Number(input.feeStructure.admissionFee);
        existingFee.tuitionPerTerm = Number(input.feeStructure.tuitionPerTerm);
        existingFee.totalEstimatedFee = Number(input.feeStructure.totalEstimatedFee);
        existingFee.otherFees = Number(input.feeStructure.otherFees || 0);
        existingFee.currency = input.feeStructure.currency || 'NPR';
        existingFee.verifiedSourceUrl = input.feeStructure.verifiedSourceUrl || null;
        existingFee.notes = input.feeStructure.notes || null;
      } else {
        this.prisma.state.feeStructures.push({
          id: this.prisma.uuid(),
          collegeProgramId: cp.id,
          verifiedSourceUrl: input.feeStructure.verifiedSourceUrl || null,
        admissionFee: Number(input.feeStructure.admissionFee),
          tuitionPerTerm: Number(input.feeStructure.tuitionPerTerm),
          totalEstimatedFee: Number(input.feeStructure.totalEstimatedFee),
          otherFees: Number(input.feeStructure.otherFees || 0),
          currency: input.feeStructure.currency || 'NPR',
          notes: input.feeStructure.notes || null,
        });
      }
    }

    if (Array.isArray(input.scholarships)) {
      this.prisma.state.scholarships = this.prisma.state.scholarships.filter(
        (s) => s.collegeProgramId !== cp.id,
      );
      for (const sch of input.scholarships) {
        this.prisma.state.scholarships.push({
          id: this.prisma.uuid(),
          collegeProgramId: cp.id,
          title: sch.title,
          type: sch.type,
          criteria: sch.criteria,
          percentage: Number(sch.percentage),
          seatsCount: sch.seatsCount != null ? Number(sch.seatsCount) : null,
          minGpa: sch.minGpa != null ? Number(sch.minGpa) : null,
          meritTier:
            sch.meritTier && sch.meritTier !== 'any' ? sch.meritTier : (sch.meritTier ?? null),
          deadline: sch.deadline ? new Date(sch.deadline) : null,
        });
      }
    }

    cp.updatedAt = new Date();
    this.prisma.persistToDisk();
    return this.getCollegeProgramDetail(cp.id);
  }

  estimateFees(id: string, input: ScholarshipEstimateInput): ScholarshipEstimate {
    const offering = this.getCollegeProgramDetail(id, {
      publicOnly: true,
      includeSyllabus: false,
      includeGallery: false,
    });
    const fee = offering.feeStructure;
    if (!fee) throw new NotFoundException('This college has not published fees for this offering.');

    const scholarships = offering.scholarships || [];
    const maxOfferedPct = Math.max(0, ...scholarships.map((s) => Number(s.percentage || 0)));
    const hasCollegeRules = scholarships.some(
      (s) =>
        s.seatsCount != null ||
        s.minGpa != null ||
        (s.meritTier != null && String(s.meritTier).trim() !== ''),
    );
    const totalScholarshipSeats = scholarships.reduce(
      (sum, s) => sum + (Number(s.seatsCount) > 0 ? Number(s.seatsCount) : 0),
      0,
    );

    const TIER_RANK: Record<string, number> = { any: 0, pass: 0, top25: 1, top10: 2 };
    const TIER_LABEL: Record<string, string> = {
      any: 'Any Pass',
      pass: 'Standard Pass',
      top25: 'Top 25% Merit',
      top10: 'Top 10% Entrance Rank',
    };

    let appliedPct = 0;
    let matchedScholarship: EvaluatedScholarshipTier | null = null;
    let evaluatedTiers: EvaluatedScholarshipTier[] = [];

    if (hasCollegeRules) {
      evaluatedTiers = scholarships.map((s) => {
        const isQuotaOnly = /^(inclusive|need|provincial|financial)/i.test(String(s.type || '').trim());
        const minGpaNum = s.minGpa != null ? Number(s.minGpa) : null;
        const gpaOk = minGpaNum == null || input.gpa >= minGpaNum;
        const reqTierRaw = s.meritTier ? (String(s.meritTier).toLowerCase() as ScholarshipMeritTier) : null;
        const reqTier = reqTierRaw || 'any';
        const tierOk =
          reqTier === 'any' ||
          reqTier === 'pass' ||
          TIER_RANK[input.entranceTier] >= (TIER_RANK[reqTier] ?? 0);
        const quotaOk = !isQuotaOnly || input.needQuota;
        const eligible = gpaOk && tierOk && quotaOk;

        let reason: string;
        if (eligible) {
          const met: string[] = [];
          if (minGpaNum != null) met.push(`+2 GPA ≥ ${minGpaNum.toFixed(2)}`);
          if (reqTier !== 'any' && reqTier !== 'pass') {
            met.push(TIER_LABEL[reqTier] || reqTier);
          }
          if (isQuotaOnly) met.push('Inclusive Quota');
          if (met.length === 0) met.push('General eligibility');
          const seatSuffix =
            s.seatsCount != null && Number(s.seatsCount) > 0
              ? ` (${Number(s.seatsCount)} seats)`
              : '';
          reason = `Qualifies: ${met.join(' • ')}${seatSuffix}`;
        } else {
          const unmet: string[] = [];
          if (!gpaOk && minGpaNum != null) unmet.push(`Requires +2 GPA ≥ ${minGpaNum.toFixed(2)}`);
          if (!tierOk) unmet.push(`Requires ${TIER_LABEL[reqTier] || reqTier}`);
          if (!quotaOk) unmet.push('Requires Inclusive / Need Quota');
          reason = unmet.join(' • ');
        }

        return {
          id: s.id,
          title: s.title,
          type: s.type,
          criteria: s.criteria,
          percentage: Number(s.percentage || 0),
          seatsCount: s.seatsCount != null ? Number(s.seatsCount) : null,
          minGpa: minGpaNum,
          meritTier: reqTierRaw,
          eligible,
          reason,
        };
      });

      const eligibleTiers = evaluatedTiers
        .filter((t) => t.eligible)
        .sort(
          (a, b) =>
            b.percentage - a.percentage || (b.seatsCount ?? 0) - (a.seatsCount ?? 0),
        );
      matchedScholarship = eligibleTiers[0] || null;
      appliedPct = matchedScholarship
        ? Math.min(100, Number(matchedScholarship.percentage || 0))
        : 0;
    } else {
      const merit = input.gpa >= 3.8 ? 50 : input.gpa >= 3.5 ? 30 : input.gpa >= 3.2 ? 15 : 0;
      const entrance = { top10: 40, top25: 20, pass: 0 }[input.entranceTier];
      appliedPct = Math.min(100, maxOfferedPct, merit + entrance + (input.needQuota ? 15 : 0));
      evaluatedTiers = scholarships.map((s) => ({
        id: s.id,
        title: s.title,
        type: s.type,
        criteria: s.criteria,
        percentage: Number(s.percentage || 0),
        seatsCount: s.seatsCount != null ? Number(s.seatsCount) : null,
        minGpa: s.minGpa != null ? Number(s.minGpa) : null,
        meritTier: s.meritTier ? (String(s.meritTier) as ScholarshipMeritTier) : null,
        eligible: appliedPct > 0,
        reason: 'General published scholarship (college has not set per-tier GPA/seat rules yet)',
      }));
    }

    const fixedFees = Number(fee.admissionFee || 0) + Number(fee.otherFees || 0);
    const tuition = Math.max(0, Number(fee.totalEstimatedFee || 0) - fixedFees);
    const estimatedSavings = Math.round((tuition * appliedPct) / 100);
    const years = Math.max(1, Number(offering.program?.durationYears || 4));
    const hostel = offering.college?.hostel;
    const hostelTotal =
      input.includeHostel && hostel?.isAvailable
        ? Math.round(Number(hostel.monthlyFee || 0) * 12 * years)
        : 0;
    const allInTotal = fixedFees + tuition - estimatedSavings + hostelTotal;

    return {
      maxOfferedPct,
      appliedPct,
      estimatedSavings,
      hostelTotal,
      allInTotal,
      netTuitionPerTerm: Math.round(Number(fee.tuitionPerTerm || 0) * (1 - appliedPct / 100)),
      annualAverage: Math.round(allInTotal / years),
      mode: hasCollegeRules ? 'college_rules' : 'standard_estimate',
      totalScholarshipSeats,
      matchedScholarship,
      evaluatedTiers,
    };
  }

  getCollegeProgramDetail(
    collegeProgramId: string,
    options?: { includeSyllabus?: boolean; includeGallery?: boolean; publicOnly?: boolean },
  ) {
    const includeSyllabus = options?.includeSyllabus ?? true;
    const includeGallery = options?.includeGallery ?? true;
    const idx = this.prisma.getCatalogIndex();

    const cp = idx.cpById.get(collegeProgramId);
    if (!cp) throw new NotFoundException('College program offering not found');

    const college = idx.collegeById.get(cp.collegeId) || null;
    const program = idx.programById.get(cp.programId) || null;
    const university = college ? idx.uniById.get(college.universityId) || null : null;
    if (options?.publicOnly && (!college || college.deletedAt || college.approvalStatus !== ApprovalStatus.APPROVED ||
        cp.status !== CollegeProgramStatus.ACTIVE || !program || program.deletedAt || !university || university.deletedAt)) {
      throw new NotFoundException('College program offering not found');
    }
    const level = program ? idx.levelById.get(program.levelId) || null : null;
    const feeStructure = idx.feeByCpId.get(cp.id) || null;
    const scholarships = idx.schByCpId.get(cp.id) || [];
    const hostel = college ? idx.hostelByColId.get(college.id) || null : null;
    const loc = college ? idx.resolvedLocationByColId.get(college.id) || null : null;
    const galleryImages = includeGallery && college ? idx.imagesByColId.get(college.id) || [] : [];

    // Include full syllabus of the university program using pre-indexed O(1) term->subjects maps
    const terms = (() => {
      if (!includeSyllabus || !program) return [];
      const progTerms = idx.termsByProgId.get(program.id) || [];
      if (progTerms.length === 0) return [];
      return progTerms.map((term) => {
        const subjects = idx.subjectsByTermId.get(term.id) || [];
        const termCreditHours = subjects.reduce(
          (acc, s) => acc + Number(s.creditHours || 0),
          0,
        );
        return { ...term, termCreditHours, subjects };
      });
    })();

    return {
      ...cp,
      feeStructure,
      scholarships,
      college: college
        ? {
            id: college.id,
            name: college.name,
            slug: college.slug,
            logoUrl: college.logoUrl,
            bannerUrl: college.bannerUrl,
            galleryImages,
            address: college.address,
            cityName: loc?.cityName || '',
            districtName: loc?.districtName || '',
            provinceName: loc?.provinceName || '',
            contactEmail: college.contactEmail,
            contactPhone: college.contactPhone,
            website: college.website,
            establishedYear: college.establishedYear,
            latitude: college.latitude,
            longitude: college.longitude,
            facilities: college.facilities || [],
            accreditations: college.accreditations || [],
            hostel,
          }
        : null,
      university: university
        ? {
            id: university.id,
            name: university.name,
            slug: university.slug,
            logoUrl: university.logoUrl,
            bannerUrl: university.bannerUrl,
          }
        : null,
      program: program
        ? {
            ...program,
            levelName: level?.name || 'Bachelor',
            syllabus: terms,
          }
        : null,
    };
  }

  enrichCollege(college: any, includeFullDetails = false, lookups?: any, publicOnly = false, includeSyllabus = true) {
    const university = lookups
      ? lookups.uniById.get(college.universityId)
      : this.prisma.state.universities.find((u) => u.id === college.universityId);
    const province = college.provinceId
      ? lookups
        ? lookups.provById.get(college.provinceId)
        : this.prisma.state.provinces.find((p) => p.id === college.provinceId)
      : null;
    const district = college.districtId
      ? lookups
        ? lookups.districtById.get(college.districtId)
        : this.prisma.state.districts.find((d) => d.id === college.districtId)
      : null;
    const city = college.cityId
      ? lookups
        ? lookups.cityById.get(college.cityId)
        : this.prisma.state.cities.find((c) => c.id === college.cityId)
      : null;
    const hostel = lookups
      ? lookups.hostelByColId.get(college.id) || null
      : this.prisma.state.hostels.find((h) => h.collegeId === college.id) || null;

    const collegeOffers: any[] = lookups
      ? lookups.allCpByColId.get(college.id) || []
      : this.prisma.state.collegePrograms.filter((cp) => cp.collegeId === college.id && (!publicOnly || (cp.status === CollegeProgramStatus.ACTIVE && !this.prisma.getCatalogIndex().programById.get(cp.programId)?.deletedAt)));

    const images: any[] = (
      lookups
        ? (lookups.imagesByColId.get(college.id) || []).slice()
        : this.prisma.state.images.filter((img) => img.collegeId === college.id)
    ).sort((a: any, b: any) => a.sortOrder - b.sortOrder);

    const visibleReviews: any[] = lookups
      ? lookups.reviewsByColId.get(college.id) || []
      : this.prisma.state.collegeReviews.filter(
          (r) => r.collegeId === college.id && !r.isHidden,
        );
    const reviewCount = visibleReviews.length;
    const averageOverall =
      reviewCount > 0
        ? Number(
            (
              visibleReviews.reduce((acc: number, r: any) => acc + r.overallRating, 0) / reviewCount
            ).toFixed(1),
          )
        : 0;

    const loc =
      lookups?.resolvedLocationByColId?.get(college.id) ||
      resolveNepalLocation(college.address, {
        provinceName: province?.name,
        districtName: district?.name,
        cityName: city?.name,
      });

    const base = {
      ...college,
      accreditations: college.accreditations || [],
      reviewSummary: {
        count: reviewCount,
        averageOverall,
      },
      universityName: university?.name || null,
      universitySlug: university?.slug || null,
      provinceName: loc.provinceName || null,
      districtName: loc.districtName || null,
      cityName: loc.cityName || null,
      hostel,
      images,
      galleryImages: images,
      offeringCount: collegeOffers.length,
    };

    if (!includeFullDetails) {
      return {
        ...base,
        offerings: collegeOffers.map((cp: any) => {
          const prog = lookups
            ? lookups.progById.get(cp.programId)
            : this.prisma.state.programs.find((p) => p.id === cp.programId);
          const lvl = prog
            ? lookups
              ? lookups.levelById.get(prog.levelId)
              : this.prisma.state.programLevels.find((l) => l.id === prog.levelId)
            : null;
          const fee = lookups
            ? lookups.feeByCpId.get(cp.id)
            : this.prisma.state.feeStructures.find((f) => f.collegeProgramId === cp.id);
          const hasScholarship = lookups
            ? lookups.schCpIds.has(cp.id)
            : this.prisma.state.scholarships.some((s) => s.collegeProgramId === cp.id);
          return {
            id: cp.id,
            programId: cp.programId,
            programName: prog?.name,
            programCode: prog?.code,
            levelName: lvl?.name || 'Bachelor',
            structureType: prog?.structureType,
            durationYears: prog?.durationYears,
            seats: cp.seats,
            totalEstimatedFee: fee?.totalEstimatedFee ?? null,
            verifiedSourceUrl: fee?.verifiedSourceUrl ?? null,
            admissionRequirements: cp.admissionRequirements || cp.eligibility || prog?.baseEligibility || null,
            hasScholarship,
          };
        }),
      };
    }

    const offerings = collegeOffers.map((cp: any) => this.getCollegeProgramDetail(cp.id, {includeSyllabus,includeGallery:includeSyllabus}));
    const faqs = this.prisma.state.collegeFaqs
      .filter((f) => f.collegeId === college.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    return {
      ...base,
      faqs,
      offerings,
    };
  }
}

