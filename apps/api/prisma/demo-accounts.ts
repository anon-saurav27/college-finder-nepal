import * as argon2 from 'argon2';
import { AffiliationStatus, ApprovalStatus, UserRole, UserStatus } from '@collegenepal/shared';
import { PrismaService } from '../src/prisma/prisma.service';

const institutions = [
  { key: 'tu', role: UserRole.UNIVERSITY, slug: 'tribhuvan-university' },
  { key: 'pu', role: UserRole.UNIVERSITY, slug: 'purbanchal-university' },
  { key: 'ku', role: UserRole.UNIVERSITY, slug: 'kathmandu-university' },
  { key: 'whitehouse', role: UserRole.COLLEGE, slug: 'himalayan-whitehouse-international-college' },
  { key: 'kcc', role: UserRole.COLLEGE, slug: 'kantipur-city-college' },
  { key: 'deerwalk', role: UserRole.COLLEGE, slug: 'deerwalk-institute-of-technology' },
] as const;

function hashDemoPassword(password: string) {
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

// The full catalog includes this campus. Older, seed-only demos need its profile too.
function includeWhiteHouse(prisma: PrismaService) {
  const slug = 'himalayan-whitehouse-international-college';
  if (prisma.state.colleges.some(college => college.slug === slug)) return;
  const university = prisma.state.universities.find(u => u.slug === 'purbanchal-university' && !u.deletedAt);
  if (!university) throw new Error('Load the university catalog before setting up institution accounts.');
  const city = prisma.state.cities.find(c => c.name.toLowerCase() === 'kathmandu');
  const district = prisma.state.districts.find(d => d.id === city?.districtId);
  const now = new Date();
  prisma.state.colleges.push({
    id: prisma.uuid(), slug, name: 'Himalayan WhiteHouse International College',
    userId: null, universityId: university.id, address: 'Ramshahpath, Putalisadak, Kathmandu',
    provinceId: district?.provinceId ?? null, districtId: district?.id ?? null, cityId: city?.id ?? null,
    latitude: 27.703363694132623, longitude: 85.31982421737837,
    description: null, logoUrl: null, bannerUrl: null, contactEmail: null, contactPhone: '01-5322688',
    website: 'http://whitehousecmt.edu.np/', establishedYear: 2001, facilities: [], accreditations: [],
    affiliationStatus: AffiliationStatus.APPROVED, approvalStatus: ApprovalStatus.APPROVED,
    deletedAt: null, createdAt: now, updatedAt: now,
  });
}

// Explicit demo setup only. Re-running it preserves password resets and removed accounts.
export async function addDemoAccounts(prisma: PrismaService) {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo accounts are disabled in production');
  includeWhiteHouse(prisma);
  const accounts: { email: string; password: string; fullName: string; role: UserRole; institution?: {userId: string | null; updatedAt: Date} }[] = [
    { email: 'admin@edupool.com', password: 'admin123', fullName: 'EduPool Admin', role: UserRole.ADMIN },
    ...Array.from({ length: 5 }, (_, index) => {
      const name = 'user' + (index + 1);
      return { email: name + '@gmail.com', password: name + '@123', fullName: 'Student ' + (index + 1), role: UserRole.USER };
    }),
  ];
  for (const { key, role, slug } of institutions) {
    const catalog = role === UserRole.COLLEGE ? prisma.state.colleges : prisma.state.universities;
    const institution = catalog.find(i => i.slug === slug);
    if (!institution) throw new Error('Missing demo institution: ' + slug);
    if (institution.deletedAt) continue;
    accounts.push({ email: key + '@edupool.com', password: key + '@123', fullName: institution.name, role, institution });
  }

  let configured = 0;
  for (const account of accounts) {
    const existing = prisma.state.users.find(user => user.email.toLowerCase() === account.email);
    const institution = account.institution;
    if (existing) {
      if (institution && (institution.userId !== existing.id || existing.role !== account.role)) {
        throw new Error('Email already belongs to a different account: ' + account.email);
      }
      continue;
    }
    const now = new Date();
    if (institution?.userId) {
      const owner = prisma.state.users.find(user => user.id === institution.userId);
      if (account.email !== 'tu@edupool.com' || owner?.id !== '00000000-0000-4000-8000-000000000002' ||
          owner.email !== 'registrar@tu.edu.np' || owner.role !== UserRole.UNIVERSITY || owner.deletedAt ||
          !(await argon2.verify(owner.passwordHash, 'UniNepal#2026'))) {
        throw new Error('Institution already has a managed account: ' + account.fullName);
      }
      owner.passwordHash = await hashDemoPassword(account.password);
      owner.email = account.email;
      owner.updatedAt = now;
      for (const session of prisma.state.refreshTokens) if (session.userId === owner.id) session.isRevoked = true;
      configured++;
      continue;
    }
    const id = prisma.uuid();
    prisma.state.users.push({
      id, email: account.email, fullName: account.fullName, role: account.role,
      passwordHash: await hashDemoPassword(account.password),
      status: UserStatus.ACTIVE, phone: null,
      failedLoginAttempts: 0, lockedUntil: null,
      deletedAt: null, createdAt: now, updatedAt: now,
    });
    if (institution) {
      institution.userId = id;
      institution.updatedAt = now;
    }
    configured++;
  }
  return configured;
}

if (require.main === module) {
  const prisma = new PrismaService();
  (async () => {
    try {
      await prisma.connect();
      const count = await addDemoAccounts(prisma);
      if (count) prisma.persistToDisk();
      await prisma.flush();
      console.log(`Configured ${count} demo accounts.`);
    } finally {
      await prisma.disconnect();
    }
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
