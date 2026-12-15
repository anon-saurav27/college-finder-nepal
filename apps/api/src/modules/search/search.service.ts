import { BadRequestException, Injectable } from '@nestjs/common';
import {
  ApprovalStatus,
  CollegeProgramStatus,
  MAX_COMPARE_PROGRAMS,
  MAX_PAGINATION_LIMIT,
  MatcherQueryInput,
  matchesNepalDistrict,
  SearchFilterQuery,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CollegesService } from '../colleges/colleges.service';
import { ProgramsService } from '../programs/programs.service';
import { UniversitiesService } from '../universities/universities.service';

export interface MatcherScoreAxis {
  score: number;
  max: number;
}

export interface ScoreBreakdown {
  eligibility: MatcherScoreAxis;
  scholarship: MatcherScoreAxis;
  budget: MatcherScoreAxis;
  interest: MatcherScoreAxis;
  location: MatcherScoreAxis;
  preferences: MatcherScoreAxis;
  diversityAdjustment: number;
}

export interface SuggestResult {
  query: string;
  tookMs: number;
  programs: {
    id: string;
    name: string;
    code: string;
    slug: string;
    levelName: string;
    universityName: string;
  }[];
  colleges: {
    id: string;
    name: string;
    slug: string;
    cityName: string;
    universityName: string;
    offeringCount: number;
  }[];
  universities: {
    id: string;
    name: string;
    slug: string;
    collegeCount: number;
    programCount: number;
  }[];
}

export interface CompareAnalysis {
  bestValueId: string | null;
  lowestFeeId: string | null;
  lowestNetFeeId: string | null;
  highestScholarshipId: string | null;
  mostSeatsId: string | null;
  highestCreditsId: string | null;
  verdictSummary: string;
  itemMetrics: Record<
    string,
    {
      maxScholarshipPct: number;
      bestNetFeeNpr: number;
      valueScore: number;
      badges: string[];
    }
  >;
}

@Injectable()
export class SearchService {
  private homeCache: { expires: number; version: number; payload: any } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly collegesService: CollegesService,
    private readonly programsService: ProgramsService,
    private readonly universitiesService: UniversitiesService,
  ) {}

  /**
   * Trigram similarity + token matching score (emulates PostgreSQL pg_trgm + full-text ranking)
   */
  private computeSearchScore(query: string, target: string): number {
    const q = query.toLowerCase().trim();
    const t = target.toLowerCase().trim();
    if (!q || !t) return 0;
    if (t.includes(q)) return 1.0;

    const tokens = q.split(/\s+/).filter(Boolean);
    const matchedTokens = tokens.filter((tok) => t.includes(tok));
    if (matchedTokens.length > 0) {
      return matchedTokens.length / tokens.length;
    }

    // Trigram Dice coefficient fallback for typo tolerance
    const trigrams = (str: string) => {
      const padded = `  ${str} `;
      const set = new Set<string>();
      for (let i = 0; i < padded.length - 2; i++) {
        set.add(padded.slice(i, i + 3));
      }
      return set;
    };
    const qTri = trigrams(q);
    const tTri = trigrams(t);
    let intersection = 0;
    for (const tri of qTri) {
      if (tTri.has(tri)) intersection++;
    }
    const similarity = (2 * intersection) / (qTri.size + tTri.size);
    return similarity >= 0.25 ? similarity : 0;
  }

  getHomePageData() {
    if (this.homeCache && this.homeCache.expires > Date.now() && this.homeCache.version === this.prisma.stateVersion) {
      return this.homeCache.payload;
    }

    const approvedUniversitiesCount = this.prisma.state.universities.filter(
      (u) => !u.deletedAt && u.approvalStatus === ApprovalStatus.APPROVED,
    ).length;
    const approvedCollegesCount = this.prisma.state.colleges.filter(
      (c) => !c.deletedAt && c.approvalStatus === ApprovalStatus.APPROVED,
    ).length;
    const activeProgramsCount = this.prisma.state.programs.filter((p) => !p.deletedAt).length;
    const idx = this.prisma.getCatalogIndex();
    const activeOfferings = this.prisma.state.collegePrograms.filter(cp => {
      const c = idx.collegeById.get(cp.collegeId);
      const p = idx.programById.get(cp.programId);
      return cp.status === CollegeProgramStatus.ACTIVE && c && !c.deletedAt && c.approvalStatus === ApprovalStatus.APPROVED && p && !p.deletedAt;
    });

    const payload = {
      stats: {
        universitiesCount: approvedUniversitiesCount,
        collegesCount: approvedCollegesCount,
        programsCount: activeProgramsCount,
        offeringsCount: activeOfferings.length,
        scholarshipsCount: this.prisma.state.scholarships.length,
      },
      recentColleges: this.prisma.state.colleges.filter(c => !c.deletedAt && c.approvalStatus === ApprovalStatus.APPROVED)
        .sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id)).slice(0,4)
        .map(c => ({id:c.id, slug:c.slug, name:c.name, address:c.address})),
      testimonials: this.prisma.state.collegeReviews.filter(r => r.featured && r.allowFeature && !r.isHidden && !r.reported)
        .flatMap(r => {
          const c = this.prisma.getCatalogIndex().collegeById.get(r.collegeId);
          return c && !c.deletedAt && c.approvalStatus === ApprovalStatus.APPROVED ? [{id:r.id, author:r.authorName, comment:r.comment, college:c.name, slug:c.slug}] : [];
        }).slice(0,3),
      featuredUniversities: this.universitiesService.listPublic({
        page: 1,
        limit: 8,
        sortBy: 'collegeCount',
        sortOrder: 'desc',
      }).data,
      featuredColleges: this.collegesService
        .listPublic({
          page: 1,
          limit: 6,
          sortBy: 'offeringCount',
          sortOrder: 'desc',
        }, ['himalayan-whitehouse-international-college', 'kantipur-city-college', 'deerwalk-institute-of-technology'])
        .data.map((c: any) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          logoUrl: c.logoUrl,
          bannerUrl: c.bannerUrl,
          address: c.address,
          cityName: c.cityName,
          provinceName: c.provinceName,
          universityId: c.universityId,
          universityName: c.universityName,
          universitySlug: c.universitySlug,
          offeringCount: c.offeringCount,
          accreditations: c.accreditations || [],
          reviewSummary: c.reviewSummary,
        })),
      popularOfferings: activeOfferings
        .slice(0, 9)
        .map((cp) =>
          this.collegesService.getCollegeProgramDetail(cp.id, {
            includeSyllabus: false,
            includeGallery: false,
          }),
        ),
      levels: this.programsService.listLevels(),
      locations: this.collegesService.getLocationsHierarchy(),
    };
    this.homeCache = { expires: Date.now() + 30000, version: this.prisma.stateVersion, payload };
    return payload;
  }

  searchOfferings(query: SearchFilterQuery) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));

    const idx = this.prisma.getCatalogIndex();
    const collegeById = idx.collegeById;
    const programById = idx.programById;
    const uniById = idx.uniById;
    const levelById = idx.levelById;
    const feeByCpId = idx.feeByCpId;
    const hostelByColId = idx.hostelByColId;
    const schCpIds = idx.schCpIds;

    const trimmedQ = query.q?.trim() || '';
    const provFilter = (query as any).province
      ? String((query as any).province).toLowerCase().trim()
      : '';
    const districtFilter = (query as any).district
      ? String((query as any).district).toLowerCase().trim()
      : '';
    const cityFilter = (query as any).city ? String((query as any).city).toLowerCase().trim() : '';
    const accFilter = (query as any).accreditation
      ? String((query as any).accreditation).toLowerCase().trim()
      : '';
    const levelFilter = query.level?.toLowerCase() || '';

    const candidates: { id: string; score: number; totalFee: number; programName: string }[] = [];

    for (const cp of this.prisma.state.collegePrograms) {
      if (cp.status !== CollegeProgramStatus.ACTIVE) continue;

      const college = collegeById.get(cp.collegeId);
      if (!college || college.deletedAt || college.approvalStatus !== ApprovalStatus.APPROVED) {
        continue;
      }

      const program = programById.get(cp.programId);
      if (!program || program.deletedAt) continue;

      const university = uniById.get(college.universityId);
      if (!university || university.deletedAt) continue;

      // Apply indexed/relational filters before loading nested arrays
      if (query.universityId && college.universityId !== query.universityId) continue;
      if (query.provinceId && college.provinceId !== query.provinceId) continue;
      if (query.districtId && college.districtId !== query.districtId) continue;
      if (query.cityId && college.cityId !== query.cityId) continue;

      const loc = idx.resolvedLocationByColId.get(college.id) || {
        provinceName: '',
        districtName: '',
        cityName: '',
      };

      if (
        provFilter &&
        !loc.provinceName.toLowerCase().includes(provFilter)
      ) {
        continue;
      }

      if (districtFilter && !matchesNepalDistrict(loc, college.address, districtFilter)) {
        continue;
      }

      if (
        cityFilter &&
        !`${loc.cityName} ${loc.districtName} ${college.address || ''}`.toLowerCase().includes(cityFilter)
      ) {
        continue;
      }

      if (query.structureType && program.structureType !== query.structureType) continue;
      if (
        query.durationYears !== undefined &&
        Number(program.durationYears) !== Number(query.durationYears)
      ) {
        continue;
      }

      if (query.level) {
        const level = levelById.get(program.levelId);
        const lvlMatch =
          program.levelId === query.level || level?.name.toLowerCase() === levelFilter;
        if (!lvlMatch) continue;
      }

      const fee = feeByCpId.get(cp.id);
      const totalFee = fee?.totalEstimatedFee ?? 0;

      if (query.minFee !== undefined && totalFee < Number(query.minFee)) continue;
      if (query.maxFee !== undefined && totalFee > Number(query.maxFee)) continue;

      if (query.scholarshipAvailable !== undefined) {
        const hasSch = schCpIds.has(cp.id);
        if (hasSch !== Boolean(query.scholarshipAvailable)) continue;
      }

      if (query.hostelAvailable !== undefined) {
        const hasHostel = Boolean(hostelByColId.get(college.id)?.isAvailable);
        if (hasHostel !== Boolean(query.hostelAvailable)) continue;
      }

      if (accFilter) {
        const matchesAcc =
          (college.accreditations || []).some((a) => a.toLowerCase().includes(accFilter)) ||
          (program.accreditationBody || '').toLowerCase().includes(accFilter);
        if (!matchesAcc) continue;
      }

      let score = 1;
      if (trimmedQ) {
        const searchableText = [
          program.name,
          program.code,
          college.name,
          university.name,
          loc.cityName,
          loc.districtName,
          college.address || '',
          program.description || '',
        ].join(' ');

        score = this.computeSearchScore(trimmedQ, searchableText);
        if (score <= 0) continue;
      }

      candidates.push({
        id: cp.id,
        score,
        totalFee,
        programName: program.name,
      });
    }

    // Sort lightweight candidates before hydrating the requested page slice
    const sortOrder = query.sortOrder === 'desc' ? -1 : 1;
    candidates.sort((a, b) => {
      if (query.sortBy === 'fee') {
        if (a.totalFee !== b.totalFee) return (a.totalFee - b.totalFee) * sortOrder;
      } else if (query.sortBy === 'name') {
        const cmp = a.programName.localeCompare(b.programName);
        if (cmp !== 0) return cmp * sortOrder;
      } else if (trimmedQ && a.score !== b.score) {
        return b.score - a.score;
      }
      return a.id.localeCompare(b.id);
    });

    const total = candidates.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const pageSlice = candidates.slice((page - 1) * limit, page * limit);
    const data = pageSlice.map((r) =>
      this.collegesService.getCollegeProgramDetail(r.id, {
        includeSyllabus: false,
        includeGallery: false,
      }),
    );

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

  suggestCatalog(rawQuery: string): SuggestResult {
    const trimmed = String(rawQuery || '').trim();
    if (trimmed.length < 2) {
      return { query: '', tookMs: 0, programs: [], colleges: [], universities: [] };
    }

    const t0 = process.hrtime.bigint();
    const needle = trimmed.toLowerCase();
    const tokens = needle.split(/\s+/).filter(Boolean);
    const idx = this.prisma.getCatalogIndex();

    const scoreText = (primary: string, secondary: string): number => {
      const p = primary.toLowerCase();
      const s = secondary.toLowerCase();
      if (p.startsWith(needle)) return 3;
      if (p.includes(needle) || s.includes(needle)) return 2;
      const combined = `${p} ${s}`;
      if (tokens.length > 0 && tokens.every((tok) => combined.includes(tok))) return 1;
      return 0;
    };

    const progHits: { score: number; item: SuggestResult['programs'][number] }[] = [];
    for (const p of this.prisma.state.programs) {
      if (p.deletedAt) continue;
      const uni = idx.uniById.get(p.universityId);
      const lvl = idx.levelById.get(p.levelId);
      const sc = scoreText(`${p.name} ${p.code}`, uni?.name || '');
      if (sc <= 0) continue;
      progHits.push({
        score: sc,
        item: {
          id: p.id,
          name: p.name,
          code: p.code,
          slug: p.slug,
          levelName: lvl?.name || 'Bachelor',
          universityName: uni?.name || 'Nepal University',
        },
      });
    }
    progHits.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));

    const colHits: { score: number; item: SuggestResult['colleges'][number] }[] = [];
    for (const c of this.prisma.state.colleges) {
      if (c.deletedAt || c.approvalStatus !== ApprovalStatus.APPROVED) continue;
      const uni = idx.uniById.get(c.universityId);
      const loc = idx.resolvedLocationByColId.get(c.id);
      const sc = scoreText(
        c.name,
        `${loc?.cityName || ''} ${loc?.districtName || ''} ${c.address || ''} ${uni?.name || ''}`,
      );
      if (sc <= 0) continue;
      colHits.push({
        score: sc,
        item: {
          id: c.id,
          name: c.name,
          slug: c.slug,
          cityName: c.address || loc?.cityName || 'Nepal',
          universityName: uni?.name || 'Affiliated College',
          offeringCount: idx.cpCountByColId.get(c.id) || 0,
        },
      });
    }
    colHits.sort(
      (a, b) =>
        b.score - a.score ||
        b.item.offeringCount - a.item.offeringCount ||
        a.item.name.localeCompare(b.item.name),
    );

    const uniHits: { score: number; item: SuggestResult['universities'][number] }[] = [];
    for (const u of this.prisma.state.universities) {
      if (u.deletedAt || u.approvalStatus !== ApprovalStatus.APPROVED) continue;
      const sc = scoreText(u.name, u.address || '');
      if (sc <= 0) continue;
      uniHits.push({
        score: sc,
        item: {
          id: u.id,
          name: u.name,
          slug: u.slug,
          collegeCount: idx.colCountByUniId.get(u.id) || 0,
          programCount: idx.progCountByUniId.get(u.id) || 0,
        },
      });
    }
    uniHits.sort(
      (a, b) =>
        b.score - a.score ||
        b.item.collegeCount - a.item.collegeCount ||
        a.item.name.localeCompare(b.item.name),
    );

    const tookMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(2));
    return {
      query: trimmed,
      tookMs,
      programs: progHits.slice(0, 4).map((h) => h.item),
      colleges: colHits.slice(0, 4).map((h) => h.item),
      universities: uniHits.slice(0, 3).map((h) => h.item),
    };
  }

  compareOfferings(idsParam: string) {
    if (!idsParam || !idsParam.trim()) {
      throw new BadRequestException('Provide between 1 and 3 collegeProgramIds in ?ids=');
    }
    const ids = Array.from(
      new Set(
        idsParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );
    if (ids.length === 0 || ids.length > MAX_COMPARE_PROGRAMS) {
      throw new BadRequestException(
        `You can compare between 1 and ${MAX_COMPARE_PROGRAMS} college programs at a time`,
      );
    }

    const items = ids.map((id) => this.collegesService.getCollegeProgramDetail(id, {publicOnly:true}));
    const parsed = items.map((item) => {
      const totalFee = Number(item.feeStructure?.totalEstimatedFee ?? 0);
      const maxScholarshipPct = Math.max(
        0,
        ...(item.scholarships || []).map((s: any) => Number(s.percentage || 0)),
      );
      const bestNetFeeNpr =
        totalFee > 0 ? Math.round(totalFee * (1 - maxScholarshipPct / 100)) : 0;
      return {
        id: item.id,
        item,
        totalFee,
        maxScholarshipPct,
        bestNetFeeNpr,
        seats: Number(item.seats || 0),
        credits: Number(item.program?.totalCreditHours || 0),
        hasHostel: Boolean(item.college?.hostel?.isAvailable),
      };
    });

    const positiveFees = parsed.filter((p) => p.totalFee > 0);
    const positiveNetFees = parsed.filter((p) => p.bestNetFeeNpr > 0);
    const maxNetFee = Math.max(1, ...positiveNetFees.map((p) => p.bestNetFeeNpr));
    const maxCredits = Math.max(1, ...parsed.map((p) => p.credits));
    const maxSeats = Math.max(1, ...parsed.map((p) => p.seats));

    const lowestFeeId =
      positiveFees.length >= 2
        ? [...positiveFees].sort((a, b) => a.totalFee - b.totalFee)[0].id
        : positiveFees[0]?.id || null;
    const lowestNetFeeId =
      positiveNetFees.length >= 2
        ? [...positiveNetFees].sort((a, b) => a.bestNetFeeNpr - b.bestNetFeeNpr)[0].id
        : positiveNetFees[0]?.id || null;
    const withSch = parsed.filter((p) => p.maxScholarshipPct > 0);
    const highestScholarshipId =
      withSch.length > 0
        ? [...withSch].sort((a, b) => b.maxScholarshipPct - a.maxScholarshipPct)[0].id
        : null;
    const withSeats = parsed.filter((p) => p.seats > 0);
    const mostSeatsId =
      withSeats.length > 0 ? [...withSeats].sort((a, b) => b.seats - a.seats)[0].id : null;
    const withCredits = parsed.filter((p) => p.credits > 0);
    const highestCreditsId =
      withCredits.length > 0 ? [...withCredits].sort((a, b) => b.credits - a.credits)[0].id : null;

    const scored = parsed.map((p) => {
      const affordScore =
        p.bestNetFeeNpr > 0
          ? Math.round(45 * (1 - p.bestNetFeeNpr / (maxNetFee * 1.2)))
          : 25;
      const schScore = Math.round((Math.min(100, p.maxScholarshipPct) / 100) * 25);
      const creditScore = Math.round((p.credits / maxCredits) * 15);
      const hostelScore = p.hasHostel ? 8 : 0;
      const seatsScore = Math.round((p.seats / maxSeats) * 7);
      const valueScore = Math.min(
        99,
        Math.max(20, affordScore + schScore + creditScore + hostelScore + seatsScore),
      );
      return { ...p, valueScore };
    });

    const bestValueEntry =
      scored.length > 0 ? [...scored].sort((a, b) => b.valueScore - a.valueScore)[0] : null;
    const bestValueId = bestValueEntry?.id || null;

    const itemMetrics: CompareAnalysis['itemMetrics'] = {};
    for (const s of scored) {
      const badges: string[] = [];
      if (s.id === bestValueId) badges.push('Best Value');
      if (s.id === lowestNetFeeId) badges.push('Lowest Net Cost');
      if (s.id === lowestFeeId) badges.push('Lowest Tuition');
      if (s.id === highestScholarshipId) badges.push('Top Scholarship');
      if (s.id === mostSeatsId) badges.push('Most Seats');
      if (s.hasHostel) badges.push('On-Campus Hostel');
      itemMetrics[s.id] = {
        maxScholarshipPct: s.maxScholarshipPct,
        bestNetFeeNpr: s.bestNetFeeNpr,
        valueScore: s.valueScore,
        badges,
      };
    }

    const verdictSummary = bestValueEntry
      ? `${bestValueEntry.item.program?.name || 'Selected course'} at ${bestValueEntry.item.college?.name || 'college'} leads on overall value (${bestValueEntry.valueScore}/100)${bestValueEntry.bestNetFeeNpr > 0 ? ` with est. net cost NPR ${bestValueEntry.bestNetFeeNpr.toLocaleString('en-US')}` : ''}${bestValueEntry.maxScholarshipPct > 0 ? ` after up to ${bestValueEntry.maxScholarshipPct}% scholarship` : ''}.`
      : 'Select offerings to compute side-by-side decision metrics.';

    const analysis: CompareAnalysis = {
      bestValueId,
      lowestFeeId,
      lowestNetFeeId,
      highestScholarshipId,
      mostSeatsId,
      highestCreditsId,
      verdictSummary,
      itemMetrics,
    };

    return {
      count: items.length,
      items,
      analysis,
    };
  }

  recommendOfferings(input: MatcherQueryInput) {
    const startedNs = process.hrtime.bigint();
    const idx = this.prisma.getCatalogIndex();
    const collegeById = idx.collegeById;
    const programById = idx.programById;
    const uniById = idx.uniById;
    const levelById = idx.levelById;
    const feeByCpId = idx.feeByCpId;
    const hostelByColId = idx.hostelByColId;
    const schByCpId = idx.schByCpId;

    const INTEREST_KEYWORDS: Record<string, string[]> = {
      'IT & Computing': [
        'csit',
        'bit',
        'bca',
        'bim',
        'computer',
        'software',
        'data',
        'cyber',
        'information technology',
        'ai',
      ],
      Engineering: [
        'be ',
        'b.e',
        'civil',
        'mechanical',
        'electrical',
        'electronics',
        'architecture',
        'engineering',
        'geomatics',
      ],
      'Business & Management': [
        'bba',
        'bbs',
        'mba',
        'bbm',
        'bpa',
        'finance',
        'management',
        'accounting',
        'business',
        'marketing',
      ],
      'Health & Medical': [
        'mbbs',
        'bds',
        'bph',
        'nursing',
        'pharmacy',
        'bmlt',
        'medical',
        'health',
        'physiotherapy',
        'optometry',
      ],
      Hospitality: ['bhm', 'bttm', 'hotel', 'tourism', 'hospitality', 'culinary'],
      'Law & Humanities': [
        'ballb',
        'llb',
        'ba ',
        'bsw',
        'law',
        'psychology',
        'journalism',
        'humanities',
        'sociology',
      ],
    };

    const gpa = Number(input.gpa ?? 3.0);
    const levelNeedle = input.level ? input.level.trim().toLowerCase() : '';
    const streamNeedle = input.stream?.trim().toLowerCase() || '';
    const interestKey = input.interest?.trim() || '';
    const interestWords =
      interestKey && interestKey !== 'Any'
        ? INTEREST_KEYWORDS[interestKey] || interestKey.toLowerCase().split(/\s+/).filter(Boolean)
        : [];
    const provNeedle = input.province?.trim().toLowerCase() || '';
    const cityNeedle = input.city?.trim().toLowerCase() || '';
    const accNeedle = input.accreditation?.trim().toLowerCase() || '';

    type EligibilityStatus = 'ELIGIBLE' | 'BORDERLINE' | 'STRETCH';
    interface Candidate {
      id: string;
      collegeId: string;
      matchScore: number;
      eligibilityStatus: EligibilityStatus;
      eligibilityRank: number;
      estimatedScholarshipPct: number;
      estimatedNetFeeNpr: number;
      scoreBreakdown: ScoreBreakdown;
      matchReasons: string[];
    }

    const candidates: Candidate[] = [];
    const positiveNetFees: number[] = [];
    let totalEvaluated = 0;
    let eligibleCount = 0;
    let borderlineCount = 0;
    let stretchCount = 0;

    for (const cp of this.prisma.state.collegePrograms) {
      if (cp.status !== CollegeProgramStatus.ACTIVE) continue;

      const college = collegeById.get(cp.collegeId);
      if (!college || college.deletedAt || college.approvalStatus !== ApprovalStatus.APPROVED) {
        continue;
      }

      const program = programById.get(cp.programId);
      if (!program || program.deletedAt) continue;

      const university = uniById.get(college.universityId);
      if (!university || university.deletedAt) continue;

      const level = levelById.get(program.levelId);
      if (
        levelNeedle &&
        levelNeedle !== 'any' &&
        level?.name.toLowerCase() !== levelNeedle &&
        program.levelId !== input.level
      ) {
        continue;
      }

      totalEvaluated++;
      const reasons: string[] = [];

      // 1. Stream & GPA Eligibility (0 - 28 pts)
      const eligibleStreams =
        Array.isArray(program.eligibleStreams) && program.eligibleStreams.length > 0
          ? program.eligibleStreams
          : ['Science', 'Management', 'Humanities'];
      const minGpa = typeof cp.minGpa === 'number' ? cp.minGpa : 2.0;
      const streamOk =
        !streamNeedle ||
        streamNeedle === 'any' ||
        eligibleStreams.some(
          (s) => s.toLowerCase().includes(streamNeedle) || s.toLowerCase() === 'any',
        );

      let eligibilityStatus: EligibilityStatus = 'STRETCH';
      let eligibilityRank = 1;
      let eligibilityScore = 4;
      if (streamOk && gpa >= minGpa) {
        eligibilityStatus = 'ELIGIBLE';
        eligibilityRank = 3;
        eligibilityScore = 28;
        eligibleCount++;
        reasons.push(`Meets ${minGpa.toFixed(1)}+ GPA requirement for ${eligibleStreams.join('/')}`);
      } else if (streamOk && gpa >= minGpa - 0.3) {
        eligibilityStatus = 'BORDERLINE';
        eligibilityRank = 2;
        eligibilityScore = 14;
        borderlineCount++;
        reasons.push(`Close to ${minGpa.toFixed(1)} GPA cutoff (borderline)`);
      } else {
        stretchCount++;
      }

      // 2. Merit Scholarship & Net Fee (0 - 18 pts)
      const schList = schByCpId.get(cp.id) || [];
      const hasScholarships = schList.length > 0;
      const estimatedScholarshipPct = !hasScholarships
        ? 0
        : gpa >= 3.8
          ? 50
          : gpa >= 3.5
            ? 35
            : gpa >= 3.2
              ? 20
              : gpa >= 2.8
                ? 10
                : 0;
      const fee = feeByCpId.get(cp.id);
      const grossFee = fee?.totalEstimatedFee ?? 0;
      const estimatedNetFeeNpr = Math.round(grossFee * (1 - estimatedScholarshipPct / 100));
      if (estimatedNetFeeNpr > 0) positiveNetFees.push(estimatedNetFeeNpr);

      let scholarshipScore = 6;
      if (estimatedScholarshipPct > 0) {
        scholarshipScore = 18;
        reasons.push(`Est. ${estimatedScholarshipPct}% merit scholarship savings`);
      } else if (hasScholarships) {
        scholarshipScore = 10;
      }

      // 3. Budget Fit (0 - 20 pts)
      let budgetScore = 14;
      if (input.maxBudgetNpr !== undefined && input.maxBudgetNpr > 0) {
        if (grossFee > 0 && estimatedNetFeeNpr <= input.maxBudgetNpr) {
          budgetScore = 20;
          reasons.push(
            `Estimated net fee (NPR ${estimatedNetFeeNpr.toLocaleString('en-US')}) fits budget`,
          );
        } else if (grossFee > 0 && estimatedNetFeeNpr <= input.maxBudgetNpr * 1.15) {
          budgetScore = 10;
          reasons.push('Close to your budget after estimated scholarship');
        } else if (grossFee === 0) {
          budgetScore = 10;
        } else {
          budgetScore = 0;
        }
      }

      // 4. Career Interest Fit (0 - 16 pts)
      let interestScore = 12;
      if (interestWords.length > 0) {
        const hay = `${program.name} ${program.code} ${program.description || ''}`.toLowerCase();
        if (interestWords.some((kw) => hay.includes(kw))) {
          interestScore = 16;
          reasons.push(`Matches your ${interestKey} career track`);
        } else {
          interestScore = 2;
        }
      }

      // 5. Location Fit (0 - 10 pts)
      const loc = idx.resolvedLocationByColId.get(college.id);
      let locationScore = 8;
      if (provNeedle || cityNeedle) {
        const locHay = `${loc?.provinceName || ''} ${loc?.districtName || ''} ${loc?.cityName || ''} ${college.address || ''}`.toLowerCase();
        const provMatch = !provNeedle || provNeedle === 'all' || locHay.includes(provNeedle);
        const cityMatch = !cityNeedle || locHay.includes(cityNeedle);
        if (provMatch && cityMatch) {
          locationScore = 10;
          reasons.push(`Located in ${college.address || loc?.cityName || loc?.provinceName || 'preferred region'}`);
        } else {
          locationScore = 2;
        }
      }

      // 6. Hostel, Scholarship & Accreditation Preferences (0 - 8 pts)
      const hasHostel = Boolean(hostelByColId.get(college.id)?.isAvailable);
      const matchesAcc =
        !accNeedle ||
        accNeedle === 'any' ||
        (college.accreditations || []).some((a) => a.toLowerCase().includes(accNeedle)) ||
        (program.accreditationBody || '').toLowerCase().includes(accNeedle);

      let prefRaw = 0;
      if (!input.needsHostel || hasHostel) {
        prefRaw += input.needsHostel ? 3 : 2;
        if (input.needsHostel && hasHostel) reasons.push('On-campus hostel available');
      }
      if (!input.needsScholarship || hasScholarships) {
        prefRaw += input.needsScholarship ? 3 : 2;
      }
      if (matchesAcc) {
        prefRaw += accNeedle && accNeedle !== 'any' ? 2 : 4;
      }
      const preferencesScore = Math.min(8, prefRaw);

      const rawScore =
        eligibilityScore +
        scholarshipScore +
        budgetScore +
        interestScore +
        locationScore +
        preferencesScore;
      const matchScore = Math.min(99, Math.max(15, Math.round(rawScore)));

      candidates.push({
        id: cp.id,
        collegeId: college.id,
        matchScore,
        eligibilityStatus,
        eligibilityRank,
        estimatedScholarshipPct,
        estimatedNetFeeNpr,
        scoreBreakdown: {
          eligibility: { score: eligibilityScore, max: 28 },
          scholarship: { score: scholarshipScore, max: 18 },
          budget: { score: budgetScore, max: 20 },
          interest: { score: interestScore, max: 16 },
          location: { score: locationScore, max: 10 },
          preferences: { score: preferencesScore, max: 8 },
          diversityAdjustment: 0,
        },
        matchReasons: reasons.slice(0, 4),
      });
    }

    const compareCandidates = (a: Candidate, b: Candidate) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      if (b.eligibilityRank !== a.eligibilityRank) return b.eligibilityRank - a.eligibilityRank;
      if (a.estimatedNetFeeNpr !== b.estimatedNetFeeNpr) {
        return a.estimatedNetFeeNpr - b.estimatedNetFeeNpr;
      }
      return a.id.localeCompare(b.id);
    };

    candidates.sort(compareCandidates);

    // Diversity-aware re-ranking: softly penalize 3rd+ offerings from the same campus
    // so top recommendations showcase distinct colleges while keeping strict descending order.
    const collegeSeenCount = new Map<string, number>();
    for (const c of candidates) {
      const seen = collegeSeenCount.get(c.collegeId) || 0;
      collegeSeenCount.set(c.collegeId, seen + 1);
      if (seen >= 2) {
        const penalty = Math.min(12, (seen - 1) * 4);
        c.scoreBreakdown.diversityAdjustment = -penalty;
        c.matchScore = Math.max(15, c.matchScore - penalty);
      }
    }
    candidates.sort(compareCandidates);

    const limit = Math.min(24, Math.max(1, Number(input.limit || 12)));
    const topSlice = candidates.slice(0, limit);

    positiveNetFees.sort((a, b) => a - b);
    const medianNetFeeNpr =
      positiveNetFees.length > 0
        ? positiveNetFees[Math.floor(positiveNetFees.length / 2)]
        : 0;
    const uniqueCollegesInTop = new Set(topSlice.map((c) => c.collegeId)).size;
    const avgMatchScore =
      topSlice.length > 0
        ? Math.round(topSlice.reduce((sum, c) => sum + c.matchScore, 0) / topSlice.length)
        : 0;

    const improvementTips: string[] = [];
    if (gpa < 3.5) {
      improvementTips.push(
        `Raising GPA from ${gpa.toFixed(2)} to 3.50+ unlocks ~35% merit scholarship tiers across top colleges.`,
      );
    } else if (gpa < 3.8) {
      improvementTips.push(
        `At ${gpa.toFixed(2)} GPA you qualify for ~35% merit waivers; 3.80+ unlocks up to 50% scholarship brackets.`,
      );
    }
    if (input.maxBudgetNpr && medianNetFeeNpr > input.maxBudgetNpr) {
      const gap = medianNetFeeNpr - input.maxBudgetNpr;
      improvementTips.push(
        `Median net fee (NPR ${medianNetFeeNpr.toLocaleString('en-US')}) sits NPR ${gap.toLocaleString('en-US')} above your cap—prioritizing merit scholarships or broadening tuition budget increases choices.`,
      );
    }
    if (eligibleCount < 5 && (input.province || input.accreditation || input.needsHostel)) {
      improvementTips.push(
        'Only a handful of campuses match all strict filters; relaxing province, council, or hostel constraints reveals more eligible programs.',
      );
    }
    if (improvementTips.length < 2 && uniqueCollegesInTop >= 3) {
      improvementTips.push(
        `Diversity-balanced ranking surfaced ${uniqueCollegesInTop} distinct colleges—compare the top 3 side-by-side to weigh tuition vs. syllabus.`,
      );
    }

    const evaluationMs = Number((Number(process.hrtime.bigint() - startedNs) / 1e6).toFixed(2));

    return {
      query: input,
      totalEvaluated,
      evaluationMeta: {
        evaluationMs,
        totalEvaluated,
        eligibleCount,
        borderlineCount,
        stretchCount,
        uniqueCollegesInTop,
        avgMatchScore,
        medianNetFeeNpr,
      },
      improvementTips: improvementTips.slice(0, 3),
      matches: topSlice.map((c) => ({
        matchScore: c.matchScore,
        eligibilityStatus: c.eligibilityStatus,
        estimatedScholarshipPct: c.estimatedScholarshipPct,
        estimatedNetFeeNpr: c.estimatedNetFeeNpr,
        scoreBreakdown: c.scoreBreakdown,
        matchReasons: c.matchReasons,
        offering: this.collegesService.getCollegeProgramDetail(c.id, {
          includeSyllabus: false,
          includeGallery: false,
        }),
      })),
    };
  }
}

