import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import {
  AffiliationStatus,
  ApprovalStatus,
  CollegeProgramStatus,
  ProgramLevelName,
  StructureType,
} from '@collegenepal/shared';

const EDUSANJAL_API = 'https://api.edusanjal.com.np/v1';
const SNAPSHOT_PATH = path.resolve(__dirname, '../prisma/data/nepal-catalog-snapshot.json');

const CITY_COORDS: Record<string, [number, number]> = {
  kathmandu: [27.7172, 85.324],
  kirtipur: [27.6788, 85.2775],
  lalitpur: [27.671, 85.325],
  patan: [27.6766, 85.3188],
  bhaktapur: [27.671, 85.4298],
  thimi: [27.6805, 85.3879],
  dhulikhel: [27.6194, 85.5386],
  banepa: [27.6327, 85.5214],
  bharatpur: [27.6833, 84.4333],
  chitwan: [27.6833, 84.4333],
  pokhara: [28.2096, 83.9856],
  lekhnath: [28.1466, 84.0846],
  biratnagar: [26.4525, 87.2718],
  dharan: [26.8125, 87.2836],
  itahari: [26.6634, 87.2747],
  butwal: [27.7006, 83.4483],
  tilottama: [27.6242, 83.4694],
  bhairahawa: [27.5057, 83.4508],
  nepalgunj: [28.05, 81.6167],
  janakpur: [26.7288, 85.9263],
  birgunj: [27.0104, 84.8777],
  hetauda: [27.4287, 85.0322],
  surkhet: [28.6019, 81.6339],
  birendranagar: [28.6019, 81.6339],
  dhangadhi: [28.6852, 80.6216],
  mahendranagar: [28.9639, 80.1771],
  damak: [26.6581, 87.7022],
  birtamod: [26.6438, 87.9882],
};

function stripHtml(html?: string | null): string | null {
  if (!html) return null;
  const cleaned = String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || null;
}

function cleanNameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function slugifySafe(value: string): string {
  const s = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return s || `item-${randomUUID().slice(0, 8)}`;
}

async function fetchJsonWithRetry<T = any>(url: string, retries = 3): Promise<T | null> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'CollegeNepalCatalogSync/1.0 (+https://collegenepal.edu.np)',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.status === 404) return null;
      if (!res.ok) {
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 350 * attempt));
          continue;
        }
        return null;
      }
      return (await res.json()) as T;
    } catch {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    }
  }
  return null;
}

async function fetchAllPaginated(endpoint: string, maxPages = 100): Promise<any[]> {
  const all: any[] = [];
  let page = 1;
  while (page <= maxPages) {
    const json = await fetchJsonWithRetry<any>(`${EDUSANJAL_API}/${endpoint}/?page=${page}`);
    if (!json || !Array.isArray(json.results) || json.results.length === 0) break;
    all.push(...json.results);
    const totalPages = Number(json.pagination?.pages || 1);
    if (page >= totalPages) break;
    page++;
    await new Promise((r) => setTimeout(r, 40));
  }
  return all;
}

async function mapConcurrent<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, idx: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await fn(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function fetchCollegesNepalHighlights() {
  const urls = [
    'https://www.collegesnepal.com/programs/tribhuvan-university/',
    'https://www.collegesnepal.com/programs/kathmandu-university/',
    'https://www.collegesnepal.com/programs/pokhara-university/',
    'https://www.collegesnepal.com/programs/purbanchal-university/',
    'https://www.collegesnepal.com/bsc-csit/',
    'https://www.collegesnepal.com/bca/',
    'https://www.collegesnepal.com/bit/',
    'https://www.collegesnepal.com/bba/',
    'https://www.collegesnepal.com/be-civil/',
    'https://www.collegesnepal.com/bhm-bachelor-hotel-management/',
  ];

  const colleges: { name: string; slug: string; sourceUrl: string }[] = [];
  const programs: { name: string; slug: string; uniSlugHint: string }[] = [];

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'CollegeNepalCatalogSync/1.0' },
      });
      if (!res.ok) continue;
      const html = await res.text();
      const uniMatch = /\/programs\/([^/]+)\//.exec(url);
      const uniHint = uniMatch ? uniMatch[1] : '';

      const collegeAnchorRegex =
        /href="(?:https:\/\/www\.collegesnepal\.com)?\/college\/([a-z0-9-]+)\/"[^>]*>([^<]{3,120})<\/a>/gi;
      for (const m of html.matchAll(collegeAnchorRegex)) {
        const slug = m[1].trim();
        const name = stripHtml(m[2]);
        if (slug && name && name.length >= 4 && !/^(view|more|college)$/i.test(name)) {
          colleges.push({ name, slug, sourceUrl: url });
        }
      }

      if (uniHint) {
        const progRegex =
          /href="https:\/\/www\.collegesnepal\.com\/([a-z0-9-]+)\/"[^>]*>([^<]{3,100})<\/a>/gi;
        for (const m of html.matchAll(progRegex)) {
          const slug = m[1].trim();
          const title = stripHtml(m[2])?.replace(/\s+Colleges$/i, '').trim();
          if (
            title &&
            title.length >= 2 &&
            !['programs', 'popular-college', 'college', 'university'].includes(slug)
          ) {
            programs.push({ name: title, slug: `${uniHint}-${slug}`, uniSlugHint: uniHint });
          }
        }
      }
    } catch {
      // Skip transient page errors gracefully
    }
  }

  return { colleges, programs };
}

function inferLevelName(rawLevel?: string | null, title = ''): ProgramLevelName {
  const s = `${rawLevel || ''} ${title}`.toLowerCase();
  if (s.includes('phd') || s.includes('doctor of philosophy')) return ProgramLevelName.PHD;
  if (s.includes('mphil') || s.includes('m.phil')) return ProgramLevelName.MPHIL;
  if (
    s.includes('master') ||
    /\bmsc\b|\bmba\b|\bmbs\b|\bmpa\b|\bmed\b|\bm\.ed\b|\bm\.a\b|\bm\.e\b|\bmd\b|\bmds\b/.test(s)
  ) {
    return ProgramLevelName.MASTER;
  }
  if (s.includes('diploma') || /\bpcl\b/.test(s)) return ProgramLevelName.DIPLOMA;
  if (s.includes('certificate') || s.includes('plus two') || s.includes('+2') || s.includes('tslc')) {
    return ProgramLevelName.CERTIFICATE;
  }
  return ProgramLevelName.BACHELOR;
}

function parseDuration(
  durationStr?: string | null,
  levelName: ProgramLevelName = ProgramLevelName.BACHELOR,
  title = '',
): { structureType: StructureType; durationUnits: number; durationYears: number } {
  const d = (durationStr || '').toLowerCase();
  const numMatch = /(\d+(?:\.\d+)?)/.exec(d);
  let years = levelName === ProgramLevelName.MASTER ? 2 : levelName === ProgramLevelName.DIPLOMA ? 3 : 4;
  if (numMatch) {
    const val = Number(numMatch[1]);
    if (d.includes('month')) years = Math.max(0.5, Number((val / 12).toFixed(1)));
    else if (d.includes('semester')) years = Math.max(1, Number((val / 2).toFixed(1)));
    else if (val > 0 && val <= 8) years = val;
  } else if (/mbbs|bds|ballb|ba\.llb|barch/i.test(title)) {
    years = 5;
  }

  const isAnnual =
    /\b(bbs|ba|bed|b\.ed|bsc(?!.*csit)|mbbs|bds|llb|diploma|pcl)\b/i.test(title) &&
    !d.includes('semester');

  if (isAnnual || levelName === ProgramLevelName.DIPLOMA || levelName === ProgramLevelName.CERTIFICATE) {
    const units = Math.max(1, Math.round(years));
    return { structureType: StructureType.YEARLY, durationUnits: units, durationYears: years };
  }

  const sems = Math.max(2, Math.round(years * 2));
  return { structureType: StructureType.SEMESTER, durationUnits: sems, durationYears: years };
}

function inferAccreditationBody(title: string, level: ProgramLevelName): string {
  const t = title.toLowerCase();
  if (
    t.includes('engineering') ||
    t.includes('architecture') ||
    /\bbe\b|\bb\.e\b|\bb\.arch\b|\bme\b/.test(t)
  ) {
    return 'NEC';
  }
  if (t.includes('mbbs') || t.includes('bds') || t.includes('pharmacy') || t.includes('bph')) {
    return 'NMC';
  }
  if (t.includes('nursing') || t.includes('bns') || t.includes('midwifery')) {
    return 'Nepal Nursing Council';
  }
  if (t.includes('law') || t.includes('llb') || t.includes('ballb')) {
    return 'Nepal Bar Council';
  }
  if (level === ProgramLevelName.DIPLOMA || level === ProgramLevelName.CERTIFICATE || t.includes('ctevt')) {
    return 'CTEVT';
  }
  return 'UGC Nepal';
}

function inferEligibleStreams(title: string, acc: string): string[] {
  const t = title.toLowerCase();
  if (acc === 'NEC' || acc === 'NMC' || acc === 'Nepal Nursing Council') {
    return acc === 'NEC' ? ['Science', 'Diploma'] : ['Science'];
  }
  if (t.includes('csit') || t.includes('bsc') || t.includes('agriculture') || t.includes('forestry')) {
    return ['Science'];
  }
  if (t.includes('bba') || t.includes('bbs') || t.includes('mba') || t.includes('mbs') || t.includes('bhm')) {
    return ['Science', 'Management', 'Humanities', 'Education'];
  }
  if (t.includes('bca') || t.includes('bit') || t.includes('bim')) {
    return ['Science', 'Management', 'Humanities'];
  }
  if (acc === 'CTEVT') {
    return ['Science', 'Management', 'Humanities', 'Diploma'];
  }
  return ['Science', 'Management', 'Humanities'];
}

function parseFeeNpr(feeString: string | null | undefined, level: ProgramLevelName, title: string): number {
  if (feeString) {
    const cleaned = feeString.replace(/,/g, '');
    const match = /(\d{5,8})/.exec(cleaned);
    if (match) {
      const val = Number(match[1]);
      if (val >= 40000 && val <= 8000000) return val;
    }
  }
  const t = title.toLowerCase();
  if (t.includes('mbbs') || t.includes('bds')) return 4168000;
  if (t.includes('engineering') || /\bbe\b/.test(t)) return 960000;
  if (t.includes('nursing')) return 780000;
  if (t.includes('csit') || t.includes('bit') || t.includes('bca') || t.includes('bim')) return 690000;
  if (t.includes('mba')) return 560000;
  if (level === ProgramLevelName.MASTER) return 420000;
  if (level === ProgramLevelName.DIPLOMA) return 240000;
  if (level === ProgramLevelName.BACHELOR) return 540000;
  return 280000;
}

function inferCityFromAddress(address?: string | null): { cityKey: string; coords: [number, number] } {
  const a = (address || '').toLowerCase();
  for (const key of Object.keys(CITY_COORDS)) {
    if (a.includes(key)) return { cityKey: key, coords: CITY_COORDS[key] };
  }
  if (a.includes('kaski')) return { cityKey: 'pokhara', coords: CITY_COORDS.pokhara };
  if (a.includes('morang')) return { cityKey: 'biratnagar', coords: CITY_COORDS.biratnagar };
  if (a.includes('sunsari')) return { cityKey: 'dharan', coords: CITY_COORDS.dharan };
  if (a.includes('rupandehi')) return { cityKey: 'butwal', coords: CITY_COORDS.butwal };
  if (a.includes('kavre')) return { cityKey: 'dhulikhel', coords: CITY_COORDS.dhulikhel };
  return { cityKey: 'kathmandu', coords: CITY_COORDS.kathmandu };
}

async function buildSnapshotFromWeb() {
  console.log('1/4 Fetching all Universities from Edusanjal API...');
  const uniList = await fetchAllPaginated('university', 20);
  console.log(`   -> ${uniList.length} universities listed. Fetching details...`);
  const uniDetails = await mapConcurrent(uniList, 6, async (u) => {
    const det = await fetchJsonWithRetry(`${EDUSANJAL_API}/university/${u.slug}/`);
    return { ...u, ...(det || {}) };
  });

  console.log('2/4 Fetching all Courses / Programs from Edusanjal API...');
  const progList = await fetchAllPaginated('program', 100);
  console.log(`   -> ${progList.length} programs listed. Fetching details for top 180 programs...`);
  const progDetailsMap = new Map<string, any>();
  await mapConcurrent(progList.slice(0, 180), 8, async (p) => {
    const det = await fetchJsonWithRetry(`${EDUSANJAL_API}/program/${p.slug}/`);
    if (det) progDetailsMap.set(p.slug, det);
  });
  const programs = progList.map((p) => ({ ...p, ...(progDetailsMap.get(p.slug) || {}) }));

  console.log('3/4 Fetching all Colleges from Edusanjal API...');
  const colList = await fetchAllPaginated('college', 100);
  console.log(`   -> ${colList.length} colleges listed. Fetching details for verified/top 240 colleges...`);
  const prioritized = [
    ...colList.filter((c) => c.is_verified),
    ...colList.filter((c) => !c.is_verified),
  ].slice(0, 240);

  const colDetailsMap = new Map<string, any>();
  await mapConcurrent(prioritized, 8, async (c) => {
    const det = await fetchJsonWithRetry(`${EDUSANJAL_API}/college/${c.slug}/`);
    if (det) colDetailsMap.set(c.slug, det);
  });
  const colleges = colList.map((c) => ({ ...c, ...(colDetailsMap.get(c.slug) || {}) }));

  console.log('4/4 Fetching supplemental Nepal listings from CollegesNepal...');
  const collegesNepal = await fetchCollegesNepalHighlights();
  console.log(
    `   -> CollegesNepal parsed ${collegesNepal.programs.length} program links and ${collegesNepal.colleges.length} college links.`,
  );

  const snapshot = {
    fetchedAt: new Date().toISOString(),
    universities: uniDetails,
    programs,
    colleges,
    collegesNepal,
  };

  fs.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
  fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot), 'utf-8');
  return snapshot;
}

async function ingestToPostgres() {
  if (process.env.NODE_ENV === 'production') throw new Error('This demo importer infers fees, locations and affiliations. Import reviewed records via the catalog management API.');
  const fromCache = process.argv.includes('--from-cache') && fs.existsSync(SNAPSHOT_PATH);
  const snapshot = fromCache
    ? JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf-8'))
    : await buildSnapshotFromWeb();

  const prisma = new PrismaClient();
  await prisma.$connect();

  try {
    const existingUnis = await prisma.university.findMany();
    const existingLevels = await prisma.programLevel.findMany();
    const existingProvinces = await prisma.province.findMany();
    const existingDistricts = await prisma.district.findMany();
    const existingCities = await prisma.city.findMany();
    const existingPrograms = await prisma.program.findMany();
    const existingColleges = await prisma.college.findMany();
    const existingOfferings = await prisma.collegeProgram.findMany();
    const existingImages = await prisma.image.findMany();

    const cityByLower = new Map(existingCities.map((c) => [c.name.toLowerCase(), c]));
    const districtById = new Map(existingDistricts.map((d) => [d.id, d]));

    const levelIdByName = new Map<ProgramLevelName, string>();
    for (const l of existingLevels) {
      levelIdByName.set(l.name as ProgramLevelName, l.id);
    }
    const defaultLevelId =
      levelIdByName.get(ProgramLevelName.BACHELOR) || existingLevels[0]?.id;

    // 1. Upsert/Merge Universities
    const uniBySlug = new Map(existingUnis.map((u) => [u.slug, u]));
    const uniByName = new Map(existingUnis.map((u) => [cleanNameKey(u.name), u]));
    const edusanjalSlugToUniId = new Map<string, string>();

    const fallbackSlug = 'national-and-international-affiliations';
    let fallbackUni = uniBySlug.get(fallbackSlug);
    if (!fallbackUni) {
      fallbackUni = await prisma.university.create({
        data: {
          id: randomUUID(),
          name: 'National & International Affiliations',
          slug: fallbackSlug,
          description:
            'Independent and multi-affiliated institutes, CTEVT vocational schools, and international degree partners operating in Nepal.',
          logoUrl:
            'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=300&q=80',
          bannerUrl:
            'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80',
          address: 'Kathmandu, Nepal',
          establishedYear: 1995,
          approvalStatus: ApprovalStatus.APPROVED,
        },
      });
      uniBySlug.set(fallbackUni.slug, fallbackUni);
      uniByName.set(cleanNameKey(fallbackUni.name), fallbackUni);
    }

    let insertedUnis = 0;
    for (const raw of snapshot.universities) {
      const title = String(raw.title || '').trim();
      const rawSlug = slugifySafe(String(raw.slug || title));
      if (!title) continue;

      const altSlug =
        rawSlug === 'mid-western-university'
          ? 'mid-west-university'
          : rawSlug === 'agricultural-and-forestry-university'
            ? 'agriculture-and-forestry-university'
            : rawSlug;

      const found =
        uniBySlug.get(rawSlug) ||
        uniBySlug.get(altSlug) ||
        uniByName.get(cleanNameKey(title));

      const estYearMatch = /\b(1[89]\d{2}|20[0-2]\d)\b/.exec(String(raw.established || ''));
      const estYear = estYearMatch ? Number(estYearMatch[1]) : null;
      const cover =
        (typeof raw.cover_image === 'object'
          ? raw.cover_image?.detail_xl || raw.cover_image?.detail_md
          : raw.cover_image) || null;
      const logo = typeof raw.logo === 'string' ? raw.logo : null;
      const cleanDesc = stripHtml(raw.description) || stripHtml(raw.introduction);
      const { cityKey } = inferCityFromAddress(raw.full_address);
      const linkedCity = cityByLower.get(cityKey) || existingCities[0];

      if (found) {
        edusanjalSlugToUniId.set(rawSlug, found.id);
        edusanjalSlugToUniId.set(found.slug, found.id);
        await prisma.university.update({
          where: { id: found.id },
          data: {
            description: found.description || cleanDesc,
            address: found.address || raw.full_address || 'Nepal',
            website: found.website || raw.website || null,
            contactPhone: found.contactPhone || raw.phone || null,
            contactEmail: found.contactEmail || raw.email || null,
            establishedYear: found.establishedYear || estYear,
            logoUrl: found.logoUrl || logo,
            bannerUrl: found.bannerUrl || cover,
          },
        });
        continue;
      }

      const created = await prisma.university.create({
        data: {
          id: randomUUID(),
          name: title,
          slug: rawSlug,
          description:
            cleanDesc ||
            `${title} is a higher-education university/board listed across Edusanjal and CollegesNepal catalogs.`,
          logoUrl:
            logo ||
            'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=300&q=80',
          bannerUrl:
            cover ||
            'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80',
          website: raw.website || null,
          contactEmail: raw.email || null,
          contactPhone: raw.phone || null,
          address: raw.full_address || 'Nepal',
          cityId: linkedCity?.id || null,
          establishedYear: estYear || 2005,
          approvalStatus: ApprovalStatus.APPROVED,
        },
      });
      insertedUnis++;
      uniBySlug.set(created.slug, created);
      uniByName.set(cleanNameKey(created.name), created);
      edusanjalSlugToUniId.set(rawSlug, created.id);
    }

    // 2. Insert Programs (Edusanjal + CollegesNepal)
    const progKeySet = new Set<string>(
      existingPrograms.map((p) => `${p.universityId}::${p.slug}`),
    );
    const progNameLevelSet = new Set<string>(
      existingPrograms.map(
        (p) => `${p.universityId}::${cleanNameKey(p.name)}::${p.levelId}`,
      ),
    );
    const progByEduSlug = new Map<string, { id: string; universityId: string; levelId: string; name: string }>();
    for (const p of existingPrograms) {
      progByEduSlug.set(p.slug, p);
    }

    const combinedPrograms = [
      ...snapshot.programs,
      ...snapshot.collegesNepal.programs.map((cp: any) => ({
        title: cp.name,
        slug: cp.slug,
        short_name: cp.name.split(' ')[0]?.slice(0, 12).toUpperCase() || 'PROG',
        affiliation: { slug: cp.uniSlugHint, title: cp.uniSlugHint },
        level: null,
        duration: '4 years',
      })),
    ];

    const programsToCreate: any[] = [];
    for (const raw of combinedPrograms) {
      const title = String(raw.title || '').trim();
      if (!title) continue;
      const eduSlug = slugifySafe(String(raw.slug || title));
      const affSlug = raw.affiliation?.slug ? slugifySafe(raw.affiliation.slug) : '';
      const uniId =
        (affSlug && (edusanjalSlugToUniId.get(affSlug) || uniBySlug.get(affSlug)?.id)) ||
        (raw.affiliation?.title && uniByName.get(cleanNameKey(raw.affiliation.title))?.id) ||
        fallbackUni.id;

      const levelName = inferLevelName(raw.level?.title, title);
      const levelId = levelIdByName.get(levelName) || defaultLevelId;
      const nameLevelKey = `${uniId}::${cleanNameKey(title)}::${levelId}`;
      const slugKey = `${uniId}::${eduSlug}`;

      if (progNameLevelSet.has(nameLevelKey) || progKeySet.has(slugKey)) {
        const matchExisting = existingPrograms.find(
          (p) =>
            p.universityId === uniId &&
            (p.slug === eduSlug || `${p.universityId}::${cleanNameKey(p.name)}::${p.levelId}` === nameLevelKey),
        );
        if (matchExisting) progByEduSlug.set(eduSlug, matchExisting);
        continue;
      }

      const { structureType, durationUnits, durationYears } = parseDuration(
        raw.duration,
        levelName,
        title,
      );
      const accBody = inferAccreditationBody(title, levelName);
      const eligibleStreams = inferEligibleStreams(title, accBody);
      const code = String(raw.short_name || title.slice(0, 10))
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]+/g, '')
        .slice(0, 24) || 'COURSE';

      const id = randomUUID();
      const row = {
        id,
        universityId: uniId,
        levelId,
        name: title,
        code,
        slug: eduSlug,
        description:
          stripHtml(raw.introduction) ||
          stripHtml(raw.description) ||
          `${title} program offered in Nepal (${durationYears} years, ${structureType.toLowerCase()} system).`,
        structureType,
        durationUnits,
        durationYears,
        totalCreditHours: durationYears * 30,
        careerProspects: stripHtml(raw.job_prospects) || null,
        baseEligibility: stripHtml(raw.eligibility) || null,
        accreditationBody: accBody,
        eligibleStreams,
      };

      programsToCreate.push(row);
      progKeySet.add(slugKey);
      progNameLevelSet.add(nameLevelKey);
      progByEduSlug.set(eduSlug, row);
    }

    if (programsToCreate.length > 0) {
      await prisma.program.createMany({
        data: programsToCreate,
        skipDuplicates: true,
      });
    }

    // 3. Insert Colleges (Edusanjal + CollegesNepal)
    const collegeBySlug = new Map(existingColleges.map((c) => [c.slug, c]));
    const collegeByName = new Map(existingColleges.map((c) => [cleanNameKey(c.name), c]));

    const combinedColleges = [
      ...snapshot.colleges,
      ...snapshot.collegesNepal.colleges.map((c: any) => ({
        title: c.name,
        slug: c.slug,
        full_address: 'Kathmandu, Nepal',
        affiliations: [],
      })),
    ];

    const collegesToCreate: any[] = [];
    const createdCollegeDetails = new Map<string, { raw: any; universityId: string; id: string }>();

    for (let i = 0; i < combinedColleges.length; i++) {
      const raw = combinedColleges[i];
      const title = String(raw.title || '').trim();
      const slug = slugifySafe(String(raw.slug || title));
      if (!title || title.length < 3) continue;

      const existingCol =
        collegeBySlug.get(slug) || collegeByName.get(cleanNameKey(title));
      if (existingCol) {
        if (Array.isArray(raw.program_offerings) || Array.isArray(raw.recent_images)) {
          createdCollegeDetails.set(existingCol.id, {
            raw,
            universityId: existingCol.universityId,
            id: existingCol.id,
          });
        }
        continue;
      }

      const affList = Array.isArray(raw.affiliations) ? raw.affiliations : [];
      let uniId = fallbackUni.id;
      for (const aff of affList) {
        const affSlug = aff?.slug ? slugifySafe(aff.slug) : '';
        const matchUni =
          (affSlug && (edusanjalSlugToUniId.get(affSlug) || uniBySlug.get(affSlug)?.id)) ||
          (aff?.title && uniByName.get(cleanNameKey(aff.title))?.id);
        if (matchUni) {
          uniId = matchUni;
          break;
        }
      }

      const { cityKey, coords } = inferCityFromAddress(raw.full_address);
      const city = cityByLower.get(cityKey) || cityByLower.get('kathmandu') || existingCities[0];
      const district = city ? districtById.get(city.districtId) : existingDistricts[0];
      const province =
        existingProvinces.find((p) => p.id === district?.provinceId) || existingProvinces[0];

      const rawLat = typeof raw.latitude === 'number' ? raw.latitude : Number(raw.latitude);
      const rawLng = typeof raw.longitude === 'number' ? raw.longitude : Number(raw.longitude);
      const hasValidGps =
        Number.isFinite(rawLat) &&
        Number.isFinite(rawLng) &&
        rawLat >= 25.5 &&
        rawLat <= 31 &&
        rawLng >= 79.5 &&
        rawLng <= 89;

      // Slight deterministic offset around city hub if exact GPS absent
      const jitterLat = ((i % 19) - 9) * 0.0022;
      const jitterLng = (((i * 7) % 19) - 9) * 0.0025;
      const latitude = hasValidGps ? rawLat : Number((coords[0] + jitterLat).toFixed(5));
      const longitude = hasValidGps ? rawLng : Number((coords[1] + jitterLng).toFixed(5));

      const cover =
        (typeof raw.cover_image === 'object'
          ? raw.cover_image?.detail_xl || raw.cover_image?.detail_md || raw.cover_image?.detail_sm
          : raw.cover_image) ||
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80';
      const logo =
        (typeof raw.logo === 'string' ? raw.logo : null) ||
        'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=300&q=80';

      const accSet = new Set<string>(['UGC Nepal']);
      const lowerTitle = title.toLowerCase();
      if (lowerTitle.includes('engineering')) accSet.add('NEC');
      if (lowerTitle.includes('medical') || lowerTitle.includes('nursing')) {
        accSet.add(lowerTitle.includes('nursing') ? 'Nepal Nursing Council' : 'NMC');
      }
      if (lowerTitle.includes('technical') || lowerTitle.includes('polytechnic')) accSet.add('CTEVT');
      if (lowerTitle.includes('multiple campus')) accSet.add('TU Constituent');

      const estMatch = /\b(1[89]\d{2}|20[0-2]\d)\b/.exec(String(raw.established || ''));
      const id = randomUUID();
      const collegeRow = {
        id,
        universityId: uniId,
        name: title,
        slug,
        description:
          stripHtml(raw.introduction) ||
          stripHtml(raw.description) ||
          `${title} located in ${raw.full_address || 'Nepal'}.`,
        logoUrl: logo,
        bannerUrl: cover,
        address: raw.full_address || city?.name || 'Nepal',
        provinceId: province?.id || null,
        districtId: district?.id || null,
        cityId: city?.id || null,
        latitude,
        longitude,
        contactEmail: raw.email || null,
        contactPhone: raw.phone || null,
        website: raw.website || null,
        establishedYear: estMatch ? Number(estMatch[1]) : null,
        facilities: Array.isArray(raw.salient_features) && raw.salient_features.length > 0
          ? raw.salient_features.slice(0, 6).map((f: any) => stripHtml(String(f)) || 'Library')
          : ['Library', 'Computer & Science Labs', 'Counseling Cell'],
        accreditations: Array.from(accSet),
        approvalStatus: ApprovalStatus.APPROVED,
        affiliationStatus: AffiliationStatus.APPROVED,
      };

      collegesToCreate.push(collegeRow);
      collegeBySlug.set(slug, collegeRow as any);
      collegeByName.set(cleanNameKey(title), collegeRow as any);
      createdCollegeDetails.set(id, { raw, universityId: uniId, id });
    }

    if (collegesToCreate.length > 0) {
      await prisma.college.createMany({
        data: collegesToCreate,
        skipDuplicates: true,
      });
    }

    // 4. Insert College Gallery Images & Verified Offerings (respecting university affiliation!)
    const existingImageSet = new Set(existingImages.map((img) => `${img.collegeId}::${img.url}`));
    const imagesToCreate: any[] = [];
    const offeringPairs = new Set(
      existingOfferings.map((o) => `${o.collegeId}::${o.programId}`),
    );
    const cpToCreate: any[] = [];
    const feeToCreate: any[] = [];
    const schToCreate: any[] = [];

    // Re-load all persisted programs by university+slug for accurate FK lookup
    const dbPrograms = await prisma.program.findMany();
    const progByUniAndSlug = new Map(dbPrograms.map((p) => [`${p.universityId}::${p.slug}`, p]));

    for (const [collegeId, entry] of createdCollegeDetails) {
      const { raw, universityId } = entry;

      if (Array.isArray(raw.recent_images)) {
        raw.recent_images.slice(0, 4).forEach((img: any, idx: number) => {
          const url = typeof img?.image === 'string' ? img.image : null;
          if (url && !existingImageSet.has(`${collegeId}::${url}`)) {
            existingImageSet.add(`${collegeId}::${url}`);
            imagesToCreate.push({
              id: randomUUID(),
              collegeId,
              url,
              caption: stripHtml(img.caption) || `${raw.title} Campus`,
              sortOrder: idx + 1,
            });
          }
        });
      }

      if (Array.isArray(raw.program_offerings)) {
        for (const off of raw.program_offerings) {
          const pSlug = off?.program?.slug ? slugifySafe(off.program.slug) : '';
          if (!pSlug) continue;

          // Strictly match program owned by the college's affiliated university (affiliation trigger compliance!)
          const matchedProgram = progByUniAndSlug.get(`${universityId}::${pSlug}`);
          if (!matchedProgram) continue;

          const pairKey = `${collegeId}::${matchedProgram.id}`;
          if (offeringPairs.has(pairKey)) continue;
          offeringPairs.add(pairKey);

          const cpId = randomUUID();
          const lvlName =
            existingLevels.find((l) => l.id === matchedProgram.levelId)?.name ||
            ProgramLevelName.BACHELOR;
          const estFee = parseFeeNpr(
            off.fee_string,
            lvlName as ProgramLevelName,
            matchedProgram.name,
          );
          const admissionFee = Math.round(estFee * 0.08);
          const units = Math.max(1, matchedProgram.durationUnits || 8);
          const tuitionPerTerm = Math.max(12000, Math.round((estFee - admissionFee) / units));

          cpToCreate.push({
            id: cpId,
            collegeId,
            programId: matchedProgram.id,
            seats: Number(off.seats) > 0 ? Number(off.seats) : 48,
            intakeMonths: ['September', 'October'],
            eligibility: matchedProgram.baseEligibility || 'Passed +2 / equivalent per university criteria.',
            minGpa: 2.2,
            entranceExam: `${matchedProgram.code} University Entrance`,
            requiredDocuments: [
              'Citizenship / National ID',
              'SEE & +2 Transcripts / Marksheets',
              'Character Certificate',
              'Passport Size Photograph',
            ],
            admissionRequirements: 'Entrance examination merit & campus counseling interview.',
            careerProspects: matchedProgram.careerProspects || 'Professional industry & academic pathways.',
            durationNotes: `${matchedProgram.durationYears} Years (${matchedProgram.structureType})`,
            applicationDeadline: new Date(Date.now() + 45 * 86400000),
            status: CollegeProgramStatus.ACTIVE,
          });

          feeToCreate.push({
            id: randomUUID(),
            collegeProgramId: cpId,
            admissionFee,
            tuitionPerTerm,
            totalEstimatedFee: estFee,
            otherFees: 10000,
            currency: 'NPR',
            notes: 'Estimated transparent NPR fee schedule synced from national catalog.',
          });

          schToCreate.push({
            id: randomUUID(),
            collegeProgramId: cpId,
            title: 'Merit & Inclusive Entrance Scholarship',
            type: 'Merit & Quota',
            criteria: 'Awarded to entrance toppers, +2 distinction holders, and inclusive provincial quotas.',
            percentage: 50,
            deadline: new Date(Date.now() + 35 * 86400000),
          });
        }
      }
    }

    await prisma.$transaction(async tx => {
      if (imagesToCreate.length > 0) {
        await tx.image.createMany({ data: imagesToCreate, skipDuplicates: true });
      }
      if (cpToCreate.length > 0) {
        await tx.collegeProgram.createMany({ data: cpToCreate, skipDuplicates: true });
        await tx.feeStructure.createMany({ data: feeToCreate, skipDuplicates: true });
        await tx.scholarship.createMany({ data: schToCreate, skipDuplicates: true });
      }
    });

    const [totalUnis, totalCols, totalProgs, totalCps, totalImgs] = await Promise.all([
      prisma.university.count({ where: { deletedAt: null } }),
      prisma.college.count({ where: { deletedAt: null } }),
      prisma.program.count({ where: { deletedAt: null } }),
      prisma.collegeProgram.count(),
      prisma.image.count(),
    ]);

    console.log(
      `Ingestion complete -> Inserted +${insertedUnis} universities, +${programsToCreate.length} programs, +${collegesToCreate.length} colleges, +${cpToCreate.length} offerings, +${imagesToCreate.length} gallery images.`,
    );
    console.log(
      `PostgreSQL 17 totals -> Universities: ${totalUnis} | Colleges: ${totalCols} | Programs/Courses: ${totalProgs} | Offerings: ${totalCps} | Images: ${totalImgs}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

ingestToPostgres().catch((err) => {
  console.error('Catalog ingestion failed:', err);
  process.exit(1);
});
