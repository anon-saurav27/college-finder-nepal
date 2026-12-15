import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  ApprovalStatus,
  matchesNepalDistrict,
  resolveNepalLocation,
} from '@collegenepal/shared';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('Nepal Campus Location Resolution & District Filtering', () => {
  it('resolves exact district, province, and city from address over stale Kathmandu fallbacks', () => {
    const staleKtmFallback = {
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
    };

    const emerald = resolveNepalLocation(
      'Sagarmatha Chowk, Bhadrapur, Jhapa',
      staleKtmFallback,
    );
    expect(emerald).toEqual({
      cityName: 'Bhadrapur, Jhapa',
      districtName: 'Jhapa',
      provinceName: 'Koshi Province',
    });
    expect(matchesNepalDistrict(emerald, 'Sagarmatha Chowk, Bhadrapur, Jhapa', 'Jhapa')).toBe(true);
    expect(matchesNepalDistrict(emerald, 'Sagarmatha Chowk, Bhadrapur, Jhapa', 'Kathmandu')).toBe(false);

    const shivagunj = resolveNepalLocation(
      'Shivagunj, Shivasatakshi, Jhapa',
      staleKtmFallback,
    );
    expect(shivagunj).toEqual({
      cityName: 'Shivasatakshi, Jhapa',
      districtName: 'Jhapa',
      provinceName: 'Koshi Province',
    });

    const tanahun = resolveNepalLocation('Damauli, Vyas, Tanahun', staleKtmFallback);
    expect(tanahun).toEqual({
      cityName: 'Vyas, Tanahun',
      districtName: 'Tanahun',
      provinceName: 'Gandaki Province',
    });
    expect(matchesNepalDistrict(tanahun, 'Damauli, Vyas, Tanahun', 'Kathmandu')).toBe(false);
  });

  it('uses right-to-left precedence so street names do not override city/district segments', () => {
    const ku = resolveNepalLocation('Kathmandu University Road, Dhulikhel');
    expect(ku.districtName).toBe('Kavrepalanchok');
    expect(ku.provinceName).toBe('Bagmati Province');
  });

  it('preserves relational fallback when address has no recognizable Nepal district or alias', () => {
    const generic = resolveNepalLocation('123 Test Campus', {
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
    });
    expect(generic).toEqual({
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
    });
  });

  describe('API integration with stale districtId/provinceId FK', () => {
    let app: INestApplication;
    let prisma: PrismaService;

    beforeAll(async () => {
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      app = moduleFixture.createNestApplication();
      configureApp(app);
      await app.init();

      prisma = app.get(PrismaService);
    });

    beforeEach(async () => {
      await seedDatabase(prisma);
      const ktmCity = prisma.state.cities.find((c) => c.name === 'Kathmandu');
      const ktmDist = prisma.state.districts.find((d) => d.name === 'Kathmandu');
      const bagmati = prisma.state.provinces.find((p) => p.name === 'Bagmati Province');
      const neb = prisma.state.universities[0];
      const prog = prisma.state.programs.find((p) => p.universityId === neb.id);
      if (!ktmCity || !ktmDist || !bagmati || !neb || !prog) {
        throw new Error('Seed data missing expected fixtures');
      }

      const colId = prisma.uuid();
      prisma.state.colleges.push({
        id: colId,
        userId: null,
        universityId: neb.id,
        name: 'Emerald (Academy) College',
        slug: 'emerald-academy-college-test',
        description: null,
        logoUrl: null,
        bannerUrl: null,
        address: 'Sagarmatha Chowk, Bhadrapur, Jhapa',
        provinceId: bagmati.id,
        districtId: ktmDist.id,
        cityId: ktmCity.id,
        latitude: 26.544,
        longitude: 88.094,
        contactEmail: null,
        contactPhone: null,
        website: null,
        establishedYear: 2005,
        facilities: [],
        accreditations: [],
        approvalStatus: ApprovalStatus.APPROVED,
        affiliationStatus: 'APPROVED' as any,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const cpId = prisma.uuid();
      prisma.state.collegePrograms.push({
        id: cpId,
        collegeId: colId,
        programId: prog.id,
        seats: 60,
        intakeMonths: ['Bhadra'],
        eligibility: 'SEE / SLC passed',
        minGpa: 2.0,
        entranceExam: null,
        requiredDocuments: [],
        admissionRequirements: null,
        careerProspects: null,
        durationNotes: null,
        applicationDeadline: null,
        status: 'ACTIVE' as any,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      prisma.bumpVersion();
    });

    afterAll(async () => {
      await app.close();
    });

    it('returns Jhapa college with Koshi Province and excludes it from Kathmandu filters', async () => {
      const jhapaSearch = await request(app.getHttpServer()).get(
        '/api/v1/search/offerings?province=Koshi&district=Jhapa',
      );
      expect(jhapaSearch.status).toBe(200);
      expect(jhapaSearch.body.data.length).toBe(1);
      expect(jhapaSearch.body.data[0].college.name).toBe('Emerald (Academy) College');
      expect(jhapaSearch.body.data[0].college.districtName).toBe('Jhapa');
      expect(jhapaSearch.body.data[0].college.provinceName).toBe('Koshi Province');
      expect(jhapaSearch.body.data[0].college.cityName).toBe('Bhadrapur, Jhapa');

      const ktmColleges = await request(app.getHttpServer()).get(
        '/api/v1/colleges?district=Kathmandu&limit=100',
      );
      expect(ktmColleges.status).toBe(200);
      const slugs = ktmColleges.body.data.map((c: any) => c.slug);
      expect(slugs).not.toContain('emerald-academy-college-test');
    });
  });
});
