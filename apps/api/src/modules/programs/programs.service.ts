import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as XLSX from 'xlsx';
import {
  ApprovalStatus,
  bulkSyllabusRowSchema,
  CreateProgramInput,
  CreateSubjectInput,
  CreateTermInput,
  MAX_PAGINATION_LIMIT,
  ProgramLevelName,
  StructureType,
  TermType,
  UserRole,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../../common/decorators';
import { slugify } from '../../common/sanitize.util';

@Injectable()
export class ProgramsService {
  constructor(private readonly prisma: PrismaService) { }

  private ensureProgramLevelsSeeded() {
    if (this.prisma.state.programLevels.length === 0) {
      const defaults = [
        { name: ProgramLevelName.CERTIFICATE, rankOrder: 1 },
        { name: ProgramLevelName.DIPLOMA, rankOrder: 2 },
        { name: ProgramLevelName.BACHELOR, rankOrder: 3 },
        { name: ProgramLevelName.MASTER, rankOrder: 4 },
        { name: ProgramLevelName.MPHIL, rankOrder: 5 },
        { name: ProgramLevelName.PHD, rankOrder: 6 },
        { name: ProgramLevelName.OTHER, rankOrder: 7 },
      ];
      for (const d of defaults) {
        this.prisma.state.programLevels.push({
          id: this.prisma.uuid(),
          name: d.name,
          rankOrder: d.rankOrder,
        });
      }
    }
  }

  private assertCanManageUniversityProgram(actor: AuthenticatedUser, universityId: string) {
    if (actor.role === UserRole.ADMIN) return;
    if (actor.role !== UserRole.UNIVERSITY) {
      throw new ForbiddenException(
        'Object-level authorization denied: You can only manage programs owned by your university.',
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
        'Object-level authorization denied: You can only manage programs owned by your university.',
      );
    }
    const uni = this.prisma.state.universities.find(
      (u) => u.id === universityId && !u.deletedAt,
    );
    if (!uni || uni.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException(
        'University account must be APPROVED by an administrator before creating or modifying programs.',
      );
    }
  }

  listLevels() {
    this.ensureProgramLevelsSeeded();
    return [...this.prisma.state.programLevels].sort((a, b) => a.rankOrder - b.rankOrder);
  }

  listPrograms(query: {
    page?: number;
    limit?: number;
    q?: string;
    universityId?: string;
    level?: string;
    structureType?: StructureType;
    durationYears?: number;
    accreditation?: string;
    stream?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    this.ensureProgramLevelsSeeded();
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));
    const q = query.q?.toLowerCase().trim();
    const accFilter = query.accreditation?.toLowerCase().trim();
    const streamFilter = query.stream?.toLowerCase().trim();

    const idx = this.prisma.getCatalogIndex();
    const uniById = idx.uniById;
    const levelById = idx.levelById;
    const collegeById = idx.collegeById;
    const cityById = idx.cityById;
    const feeByCpId = idx.feeByCpId;
    const termsByProg = idx.termsByProgId;
    const subjectsByTerm = idx.subjectsByTermId;

    const approvedCollegesByUni = new Map<string, any[]>();
    for (const c of this.prisma.state.colleges) {
      if (c.deletedAt || c.approvalStatus !== ApprovalStatus.APPROVED) continue;
      const list = approvedCollegesByUni.get(c.universityId);
      if (list) list.push(c);
      else approvedCollegesByUni.set(c.universityId, [c]);
    }

    const collegeCounts = new Map<string, number>();
    const offeringsByProg = new Map<string, any[]>();
    for (const cp of this.prisma.state.collegePrograms) {
      if (cp.status !== 'ACTIVE') continue;
      const col = collegeById.get(cp.collegeId);
      if (!col || col.deletedAt || col.approvalStatus !== ApprovalStatus.APPROVED) continue;
      collegeCounts.set(cp.programId, (collegeCounts.get(cp.programId) || 0) + 1);
      const list = offeringsByProg.get(cp.programId);
      if (list) list.push({ cp, col });
      else offeringsByProg.set(cp.programId, [{ cp, col }]);
    }

    let filtered = this.prisma.state.programs.filter((p) => {
      if (p.deletedAt) return false;
      if (query.universityId && p.universityId !== query.universityId) return false;
      if (query.structureType && p.structureType !== query.structureType) return false;
      if (query.durationYears && Number(p.durationYears) !== Number(query.durationYears)) {
        return false;
      }
      if (query.level) {
        const lvl = levelById.get(p.levelId);
        if (
          p.levelId !== query.level &&
          lvl?.name.toLowerCase() !== query.level.toLowerCase()
        ) {
          return false;
        }
      }
      if (accFilter) {
        const body = (p.accreditationBody || '').toLowerCase();
        if (!body.includes(accFilter)) return false;
      }
      if (streamFilter) {
        const streams =
          Array.isArray(p.eligibleStreams) && p.eligibleStreams.length > 0
            ? p.eligibleStreams
            : ['Science', 'Management', 'Humanities'];
        if (!streams.some((s) => s.toLowerCase().includes(streamFilter))) return false;
      }
      if (q) {
        const uni = uniById.get(p.universityId);
        const hay = `${p.name} ${p.code} ${p.description || ''} ${uni?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortOrder = query.sortOrder === 'desc' ? -1 : 1;
    filtered = filtered.sort((a, b) => {
      if (query.sortBy === 'durationYears') {
        return (Number(a.durationYears) - Number(b.durationYears)) * sortOrder;
      }
      if (query.sortBy === 'totalCreditHours') {
        return (Number(a.totalCreditHours) - Number(b.totalCreditHours)) * sortOrder;
      }
      if (query.sortBy === 'collegeCount') {
        const diff = (collegeCounts.get(a.id) || 0) - (collegeCounts.get(b.id) || 0);
        if (diff !== 0) return diff * sortOrder;
      }
      return a.name.localeCompare(b.name) * sortOrder;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const data = filtered.slice((page - 1) * limit, page * limit).map((p) => {
      const uni = uniById.get(p.universityId);
      const lvl = levelById.get(p.levelId);
      const rawTerms = termsByProg.get(p.id) || [];
      const syllabus = rawTerms.map((term) => {
        const subjects = subjectsByTerm.get(term.id) || [];
        const termCreditHours = subjects.reduce((acc, s) => acc + Number(s.creditHours || 0), 0);
        return { ...term, termCreditHours, subjects };
      });
      const seenSampleColIds = new Set<string>();
      const sampleColleges: {
        offeringId: string | null;
        collegeId: string;
        collegeName: string;
        collegeSlug: string;
        cityName: string;
        totalEstimatedFee: number | null;
        isDirectOffering: boolean;
      }[] = [];

      for (const { cp, col } of offeringsByProg.get(p.id) || []) {
        if (seenSampleColIds.has(col.id)) continue;
        seenSampleColIds.add(col.id);
        sampleColleges.push({
          offeringId: cp.id,
          collegeId: col.id,
          collegeName: col.name,
          collegeSlug: col.slug,
          cityName: (col.cityId ? cityById.get(col.cityId)?.name : null) || col.address || 'Nepal',
          totalEstimatedFee: feeByCpId.get(cp.id)?.totalEstimatedFee ?? null,
          isDirectOffering: true,
        });
        if (sampleColleges.length >= 4) break;
      }

      if (sampleColleges.length === 0) {
        for (const col of (approvedCollegesByUni.get(p.universityId) || []).slice(0, 3)) {
          sampleColleges.push({
            offeringId: null,
            collegeId: col.id,
            collegeName: col.name,
            collegeSlug: col.slug,
            cityName: (col.cityId ? cityById.get(col.cityId)?.name : null) || col.address || 'Nepal',
            totalEstimatedFee: null,
            isDirectOffering: false,
          });
        }
      }

      return {
        ...p,
        totalCreditHours:
          syllabus.length > 0
            ? syllabus.reduce((acc, t) => acc + t.termCreditHours, 0)
            : p.totalCreditHours,
        universityName: uni?.name || null,
        universitySlug: uni?.slug || null,
        levelName: lvl?.name || ProgramLevelName.BACHELOR,
        termCount: syllabus.length,
        collegeCount: collegeCounts.get(p.id) || 0,
        sampleColleges,
        syllabus,
      };
    });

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

  getProgramWithSyllabus(programId: string) {
    this.ensureProgramLevelsSeeded();
    const program = this.prisma.state.programs.find(
      (p) => (p.id === programId || p.slug === programId) && !p.deletedAt,
    );
    if (!program) {
      throw new NotFoundException('Program not found');
    }

    const university = this.prisma.state.universities.find(
      (u) => u.id === program.universityId,
    );
    const level = this.prisma.state.programLevels.find((l) => l.id === program.levelId);

    const terms = this.prisma.state.terms
      .filter((t) => t.programId === program.id)
      .sort((a, b) => a.termNumber - b.termNumber)
      .map((term) => {
        const subjects = this.prisma.state.subjects
          .filter((s) => s.termId === term.id)
          .sort((a, b) => a.orderIndex - b.orderIndex || a.code.localeCompare(b.code));
        const termCreditHours = subjects.reduce((acc, s) => acc + Number(s.creditHours || 0), 0);
        return {
          ...term,
          termCreditHours,
          subjects,
        };
      });

    const totalCreditHours = terms.reduce((acc, t) => acc + t.termCreditHours, 0);

    const collegeById = new Map(this.prisma.state.colleges.map((c) => [c.id, c]));
    const cityById = new Map(this.prisma.state.cities.map((c) => [c.id, c]));
    const provById = new Map(this.prisma.state.provinces.map((p) => [p.id, p]));
    const feeByCpId = new Map(this.prisma.state.feeStructures.map((f) => [f.collegeProgramId, f]));
    const schCpIds = new Set(this.prisma.state.scholarships.map((s) => s.collegeProgramId));

    const offeringColIds = new Set<string>();
    const offeringColleges = this.prisma.state.collegePrograms
      .filter((cp) => {
        if (cp.programId !== program.id || cp.status !== 'ACTIVE') return false;
        const col = collegeById.get(cp.collegeId);
        return Boolean(col && !col.deletedAt && col.approvalStatus === ApprovalStatus.APPROVED);
      })
      .map((cp) => {
        const col = collegeById.get(cp.collegeId)!;
        offeringColIds.add(col.id);
        const cityName = (col.cityId ? cityById.get(col.cityId)?.name : null) || 'Nepal';
        const provinceName =
          (col.provinceId ? provById.get(col.provinceId)?.name : null) || 'Bagmati Province';
        return {
          offeringId: cp.id,
          collegeId: col.id,
          collegeName: col.name,
          collegeSlug: col.slug,
          cityName,
          provinceName,
          address: col.address || cityName,
          bannerUrl: col.bannerUrl || null,
          logoUrl: col.logoUrl || null,
          seats: cp.seats,
          totalEstimatedFee: feeByCpId.get(cp.id)?.totalEstimatedFee ?? null,
          hasScholarship: schCpIds.has(cp.id),
          accreditations: col.accreditations || [],
        };
      });

    const affiliatedUniversityColleges = this.prisma.state.colleges
      .filter(
        (c) =>
          c.universityId === program.universityId &&
          !c.deletedAt &&
          c.approvalStatus === ApprovalStatus.APPROVED &&
          !offeringColIds.has(c.id),
      )
      .slice(0, 12)
      .map((c) => {
        const cityName = (c.cityId ? cityById.get(c.cityId)?.name : null) || 'Nepal';
        const provinceName =
          (c.provinceId ? provById.get(c.provinceId)?.name : null) || 'Bagmati Province';
        return {
          collegeId: c.id,
          collegeName: c.name,
          collegeSlug: c.slug,
          cityName,
          provinceName,
          address: c.address || cityName,
          bannerUrl: c.bannerUrl || null,
          logoUrl: c.logoUrl || null,
          accreditations: c.accreditations || [],
        };
      });

    return {
      ...program,
      totalCreditHours,
      universityName: university?.name || null,
      universitySlug: university?.slug || null,
      levelName: level?.name || ProgramLevelName.BACHELOR,
      collegeCount: offeringColleges.length,
      offeringColleges,
      affiliatedUniversityColleges,
      syllabus: terms,
    };
  }

  listProgramColleges(
    idOrSlug: string,
    query: {
      page?: number;
      limit?: number;
      q?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const program = this.prisma.state.programs.find(
      (p) => (p.id === idOrSlug || p.slug === idOrSlug) && !p.deletedAt,
    );
    if (!program) {
      throw new NotFoundException('Program not found');
    }

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(36, Math.max(1, Number(query.limit || 6)));
    const q = query.q?.toLowerCase().trim() || '';

    const collegeById = new Map(this.prisma.state.colleges.map((c) => [c.id, c]));
    const cityById = new Map(this.prisma.state.cities.map((c) => [c.id, c]));
    const provById = new Map(this.prisma.state.provinces.map((p) => [p.id, p]));
    const feeByCpId = new Map(this.prisma.state.feeStructures.map((f) => [f.collegeProgramId, f]));
    const schCpIds = new Set(this.prisma.state.scholarships.map((s) => s.collegeProgramId));

    const seenDirectColIds = new Set<string>();
    const directItems = this.prisma.state.collegePrograms
      .filter((cp) => {
        if (cp.programId !== program.id || cp.status !== 'ACTIVE') return false;
        const col = collegeById.get(cp.collegeId);
        if (!col || col.deletedAt || col.approvalStatus !== ApprovalStatus.APPROVED) return false;
        if (seenDirectColIds.has(col.id)) return false;
        seenDirectColIds.add(col.id);
        return true;
      })
      .map((cp) => {
        const col = collegeById.get(cp.collegeId)!;
        const cityName = (col.cityId ? cityById.get(col.cityId)?.name : null) || 'Nepal';
        const provinceName =
          (col.provinceId ? provById.get(col.provinceId)?.name : null) || 'Bagmati Province';
        return {
          offeringId: cp.id,
          collegeId: col.id,
          collegeName: col.name,
          collegeSlug: col.slug,
          cityName,
          provinceName,
          address: col.address || cityName,
          bannerUrl: col.bannerUrl || null,
          logoUrl: col.logoUrl || null,
          seats: cp.seats,
          totalEstimatedFee: feeByCpId.get(cp.id)?.totalEstimatedFee ?? null,
          hasScholarship: schCpIds.has(cp.id),
          accreditations: col.accreditations || [],
        };
      });

    const mode: 'direct' | 'affiliated' = directItems.length > 0 ? 'direct' : 'affiliated';

    let items: any[] =
      mode === 'direct'
        ? directItems
        : this.prisma.state.colleges
            .filter(
              (c) =>
                c.universityId === program.universityId &&
                !c.deletedAt &&
                c.approvalStatus === ApprovalStatus.APPROVED,
            )
            .map((c) => {
              const cityName = (c.cityId ? cityById.get(c.cityId)?.name : null) || 'Nepal';
              const provinceName =
                (c.provinceId ? provById.get(c.provinceId)?.name : null) || 'Bagmati Province';
              return {
                offeringId: null,
                collegeId: c.id,
                collegeName: c.name,
                collegeSlug: c.slug,
                cityName,
                provinceName,
                address: c.address || cityName,
                bannerUrl: c.bannerUrl || null,
                logoUrl: c.logoUrl || null,
                seats: null,
                totalEstimatedFee: null,
                hasScholarship: false,
                accreditations: c.accreditations || [],
              };
            });

    if (q) {
      items = items.filter((item) =>
        `${item.collegeName} ${item.cityName} ${item.provinceName} ${item.address}`
          .toLowerCase()
          .includes(q),
      );
    }

    const sortOrder = query.sortOrder === 'desc' ? -1 : 1;
    items.sort((a, b) => {
      if (query.sortBy === 'fee') {
        const feeA = a.totalEstimatedFee && a.totalEstimatedFee > 0 ? a.totalEstimatedFee : Number.MAX_SAFE_INTEGER;
        const feeB = b.totalEstimatedFee && b.totalEstimatedFee > 0 ? b.totalEstimatedFee : Number.MAX_SAFE_INTEGER;
        if (feeA !== feeB) return (feeA - feeB) * sortOrder;
      } else if (query.sortBy === 'seats') {
        const sA = Number(a.seats || 0);
        const sB = Number(b.seats || 0);
        if (sA !== sB) return (sA - sB) * sortOrder;
      }
      return a.collegeName.localeCompare(b.collegeName) * sortOrder;
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const data = items.slice((safePage - 1) * limit, safePage * limit);

    return {
      mode,
      programId: program.id,
      programName: program.name,
      data,
      meta: {
        page: safePage,
        limit,
        total,
        totalPages,
        hasNextPage: safePage < totalPages,
        hasPrevPage: safePage > 1,
      },
    };
  }

  createProgram(actor: AuthenticatedUser, input: CreateProgramInput) {
    this.ensureProgramLevelsSeeded();
    if (actor.role === UserRole.UNIVERSITY) {
      const deletedUni = this.prisma.state.universities.find(
        (u) => u.userId === actor.sub && !!u.deletedAt,
      );
      if (deletedUni) {
        throw new ForbiddenException(
          'Your university account has been soft-deleted. Submit a restore and approval request to the administrator.',
        );
      }
    }

    const targetUniversityId =
      actor.role === UserRole.ADMIN
        ? input.universityId || actor.universityId
        : actor.universityId;

    if (!targetUniversityId) {
      throw new BadRequestException('universityId is required to create a program');
    }

    this.assertCanManageUniversityProgram(actor, targetUniversityId);

    const uni = this.prisma.state.universities.find(
      (u) => u.id === targetUniversityId && !u.deletedAt,
    );
    if (!uni) {
      throw new NotFoundException('Target university not found');
    }

    let level = this.prisma.state.programLevels.find(
      (l) =>
        l.id === input.levelId ||
        (input.levelName && l.name.toLowerCase() === input.levelName.toLowerCase()),
    );
    if (!level) {
      level = this.prisma.state.programLevels.find(
        (l) => l.name === ProgramLevelName.BACHELOR,
      )!;
    }

    // Check scoped uniqueness: same university cannot have duplicate (name, levelId)
    const duplicate = this.prisma.state.programs.find(
      (p) =>
        !p.deletedAt &&
        p.universityId === targetUniversityId &&
        p.levelId === level!.id &&
        p.name.toLowerCase() === input.name.trim().toLowerCase(),
    );
    if (duplicate) {
      throw new ConflictException(
        `Program "${input.name}" (${level.name}) already exists in ${uni.name}`,
      );
    }

    const durationYears =
      input.structureType === StructureType.YEARLY
        ? input.durationUnits
        : Number((input.durationUnits / 2).toFixed(1));

    const now = new Date();
    const id = this.prisma.uuid();
    const baseSlug = slugify(`${uni.slug}-${input.code || input.name}`);
    const slug = this.prisma.state.programs.some(
      (p) => p.universityId === targetUniversityId && p.slug === baseSlug,
    )
      ? `${baseSlug}-${id.slice(0, 6)}`
      : baseSlug;

    const program = {
      id,
      universityId: targetUniversityId,
      levelId: level.id,
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
      slug,
      description: input.description || null,
      structureType: input.structureType,
      durationUnits: input.durationUnits,
      durationYears,
      totalCreditHours: 0,
      careerProspects: input.careerProspects || null,
      baseEligibility: input.baseEligibility || null,
      accreditationBody: (input as any).accreditationBody || null,
      eligibleStreams: Array.isArray((input as any).eligibleStreams)
        ? (input as any).eligibleStreams
        : ['Science', 'Management', 'Humanities'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.prisma.state.programs.push(program);
    this.prisma.persistToDisk();

    return this.getProgramWithSyllabus(program.id);
  }

  updateProgram(actor: AuthenticatedUser, programId: string, input: Partial<CreateProgramInput>) {
    const program = this.prisma.state.programs.find(
      (p) => p.id === programId && !p.deletedAt,
    );
    if (!program) throw new NotFoundException('Program not found');

    this.assertCanManageUniversityProgram(actor, program.universityId);

    if (input.name) program.name = input.name.trim();
    if (input.code) program.code = input.code.trim().toUpperCase();
    if (input.description !== undefined) program.description = input.description || null;
    if (input.structureType) program.structureType = input.structureType;
    if (input.durationUnits) program.durationUnits = input.durationUnits;
    program.durationYears =
      program.structureType === StructureType.YEARLY
        ? program.durationUnits
        : Number((program.durationUnits / 2).toFixed(1));
    if (input.careerProspects !== undefined) {
      program.careerProspects = input.careerProspects || null;
    }
    if (input.baseEligibility !== undefined) {
      program.baseEligibility = input.baseEligibility || null;
    }
    program.updatedAt = new Date();

    this.prisma.persistToDisk();
    return this.getProgramWithSyllabus(program.id);
  }

  deleteProgram(actor: AuthenticatedUser, programId: string) {
    const program = this.prisma.state.programs.find(
      (p) => p.id === programId && !p.deletedAt,
    );
    if (!program) throw new NotFoundException('Program not found');

    this.assertCanManageUniversityProgram(actor, program.universityId);
    program.deletedAt = new Date();
    program.updatedAt = new Date();
    this.prisma.persistToDisk();
    return { message: 'Program deleted successfully' };
  }

  addTerm(actor: AuthenticatedUser, programId: string, input: CreateTermInput) {
    const program = this.prisma.state.programs.find(
      (p) => p.id === programId && !p.deletedAt,
    );
    if (!program) throw new NotFoundException('Program not found');
    this.assertCanManageUniversityProgram(actor, program.universityId);

    // Ensure TermType aligns with Program.structureType
    const expectedType =
      program.structureType === StructureType.YEARLY ? TermType.YEAR : TermType.SEMESTER;
    if (input.type !== expectedType) {
      throw new BadRequestException(
        `Program has structureType=${program.structureType}; term type must be ${expectedType}`,
      );
    }

    if (input.termNumber > program.durationUnits) {
      throw new BadRequestException(
        `Term number (${input.termNumber}) cannot exceed program durationUnits (${program.durationUnits})`,
      );
    }

    const existing = this.prisma.state.terms.find(
      (t) => t.programId === program.id && t.termNumber === input.termNumber,
    );
    if (existing) {
      throw new ConflictException(
        `${expectedType} ${input.termNumber} already exists for this program`,
      );
    }

    const defaultTitle =
      expectedType === TermType.YEAR
        ? `Year ${input.termNumber}`
        : `Semester ${input.termNumber}`;

    const term = {
      id: this.prisma.uuid(),
      programId: program.id,
      type: expectedType,
      termNumber: input.termNumber,
      title: input.title || defaultTitle,
    };

    this.prisma.state.terms.push(term);
    this.prisma.persistToDisk();
    return term;
  }

  addSubject(actor: AuthenticatedUser, termId: string, input: CreateSubjectInput) {
    const term = this.prisma.state.terms.find((t) => t.id === termId);
    if (!term) throw new NotFoundException('Term not found');

    const program = this.prisma.state.programs.find(
      (p) => p.id === term.programId && !p.deletedAt,
    );
    if (!program) throw new NotFoundException('Parent program not found');

    this.assertCanManageUniversityProgram(actor, program.universityId);

    const subject = {
      id: this.prisma.uuid(),
      termId: term.id,
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      creditHours: Number(input.creditHours),
      isElective: Boolean(input.isElective),
      electiveGroup: input.electiveGroup || null,
      description: input.description || null,
      theoryMarks: input.theoryMarks ?? null,
      practicalMarks: input.practicalMarks ?? null,
      orderIndex: input.orderIndex ?? 0,
    };

    this.prisma.state.subjects.push(subject);
    this.recalculateProgramCredits(program.id);
    this.prisma.persistToDisk();

    return subject;
  }

  updateSubject(
    actor: AuthenticatedUser,
    subjectId: string,
    input: Partial<CreateSubjectInput>,
  ) {
    const subject = this.prisma.state.subjects.find((s) => s.id === subjectId);
    if (!subject) throw new NotFoundException('Subject not found');

    const term = this.prisma.state.terms.find((t) => t.id === subject.termId)!;
    const program = this.prisma.state.programs.find((p) => p.id === term.programId)!;
    this.assertCanManageUniversityProgram(actor, program.universityId);

    if (input.code !== undefined) subject.code = input.code.trim().toUpperCase();
    if (input.name !== undefined) subject.name = input.name.trim();
    if (input.creditHours !== undefined) subject.creditHours = Number(input.creditHours);
    if (input.isElective !== undefined) subject.isElective = Boolean(input.isElective);
    if (input.electiveGroup !== undefined) subject.electiveGroup = input.electiveGroup || null;
    if (input.description !== undefined) subject.description = input.description || null;
    if (input.theoryMarks !== undefined) subject.theoryMarks = input.theoryMarks ?? null;
    if (input.practicalMarks !== undefined) subject.practicalMarks = input.practicalMarks ?? null;
    if (input.orderIndex !== undefined) subject.orderIndex = input.orderIndex;

    this.recalculateProgramCredits(program.id);
    this.prisma.persistToDisk();
    return subject;
  }

  deleteSubject(actor: AuthenticatedUser, subjectId: string) {
    const idx = this.prisma.state.subjects.findIndex((s) => s.id === subjectId);
    if (idx === -1) throw new NotFoundException('Subject not found');
    const subject = this.prisma.state.subjects[idx];
    const term = this.prisma.state.terms.find((t) => t.id === subject.termId)!;
    const program = this.prisma.state.programs.find((p) => p.id === term.programId)!;
    this.assertCanManageUniversityProgram(actor, program.universityId);

    this.prisma.state.subjects.splice(idx, 1);
    this.recalculateProgramCredits(program.id);
    this.prisma.persistToDisk();
    return { message: 'Subject deleted' };
  }

  /**
   * Bulk import syllabus via CSV/Excel buffer or JSON rows with row-by-row Zod validation and preview (dryRun).
   */
  bulkImportSyllabus(
    actor: AuthenticatedUser,
    programId: string,
    payload: {
      csvText?: string;
      fileBuffer?: Buffer;
      rows?: any[];
      dryRun?: boolean;
      replaceExisting?: boolean;
    },
  ) {
    const program = this.prisma.state.programs.find(
      (p) => p.id === programId && !p.deletedAt,
    );
    if (!program) throw new NotFoundException('Program not found');
    this.assertCanManageUniversityProgram(actor, program.universityId);

    let rawRows: any[] = [];
    if (Array.isArray(payload.rows)) {
      rawRows = payload.rows;
    } else if (payload.fileBuffer) {
      try {
        const workbook = XLSX.read(payload.fileBuffer, { type: 'buffer', sheetRows: 5002 });
        rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
      } catch {
        throw new BadRequestException('The syllabus file could not be read.');
      }
      if (rawRows.length > 5000) throw new BadRequestException('Import up to 5,000 syllabus rows at a time.');
    } else if (typeof payload.csvText === 'string' && payload.csvText.trim()) {
      const workbook = XLSX.read(payload.csvText, { type: 'string' });
      const firstSheet = workbook.SheetNames[0];
      rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet]);
    } else {
      throw new BadRequestException('Provide csvText, fileBuffer, or rows for bulk import');
    }

    const validRows: any[] = [];
    const errors: { row: number; message: string }[] = [];

    rawRows.forEach((raw, idx) => {
      const parsed = bulkSyllabusRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push({
          row: idx + 1,
          message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        });
        return;
      }
      if (parsed.data.termNumber > program.durationUnits) {
        errors.push({
          row: idx + 1,
          message: `termNumber (${parsed.data.termNumber}) exceeds program durationUnits (${program.durationUnits})`,
        });
        return;
      }
      validRows.push(parsed.data);
    });

    if (errors.length > 0) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Syllabus Bulk Import Validation Failed',
        message: `${errors.length} row(s) failed validation`,
        validCount: validRows.length,
        errors,
      });
    }

    const termType =
      program.structureType === StructureType.YEARLY ? TermType.YEAR : TermType.SEMESTER;

    if (payload.dryRun) {
      const totalPreviewCredits = validRows.reduce((s, r) => s + Number(r.creditHours), 0);
      return {
        dryRun: true,
        validCount: validRows.length,
        totalPreviewCredits,
        preview: validRows,
      };
    }

    if (payload.replaceExisting) {
      const existingTermIds = new Set(
        this.prisma.state.terms.filter((t) => t.programId === program.id).map((t) => t.id),
      );
      this.prisma.state.subjects = this.prisma.state.subjects.filter(
        (s) => !existingTermIds.has(s.termId),
      );
      this.prisma.state.terms = this.prisma.state.terms.filter(
        (t) => t.programId !== program.id,
      );
    }

    for (const row of validRows) {
      let term = this.prisma.state.terms.find(
        (t) => t.programId === program.id && t.termNumber === row.termNumber,
      );
      if (!term) {
        term = {
          id: this.prisma.uuid(),
          programId: program.id,
          type: termType,
          termNumber: row.termNumber,
          title:
            row.termTitle ||
            (termType === TermType.YEAR
              ? `Year ${row.termNumber}`
              : `Semester ${row.termNumber}`),
        };
        this.prisma.state.terms.push(term);
      }

      this.prisma.state.subjects.push({
        id: this.prisma.uuid(),
        termId: term.id,
        code: row.code.trim().toUpperCase(),
        name: row.name.trim(),
        creditHours: Number(row.creditHours),
        isElective: Boolean(row.isElective),
        electiveGroup: row.electiveGroup || null,
        description: row.description || null,
        theoryMarks: row.theoryMarks ?? null,
        practicalMarks: row.practicalMarks ?? null,
        orderIndex: row.orderIndex ?? 0,
      });
    }

    this.recalculateProgramCredits(program.id);
    this.prisma.persistToDisk();

    return {
      dryRun: false,
      importedCount: validRows.length,
      program: this.getProgramWithSyllabus(program.id),
    };
  }

  private recalculateProgramCredits(programId: string) {
    const program = this.prisma.state.programs.find((p) => p.id === programId);
    if (!program) return;
    const termIds = new Set(
      this.prisma.state.terms.filter((t) => t.programId === programId).map((t) => t.id),
    );
    const total = this.prisma.state.subjects
      .filter((s) => termIds.has(s.termId))
      .reduce((acc, s) => acc + Number(s.creditHours || 0), 0);
    program.totalCreditHours = total;
    program.updatedAt = new Date();
  }
}

