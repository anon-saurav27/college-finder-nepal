import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('Institution discovery', () => {
  let app: INestApplication;
  let db: PrismaService;
  beforeAll(async () => {
    app=(await Test.createTestingModule({imports:[AppModule]}).compile()).createNestApplication();
    configureApp(app); await app.init();
    db=app.get(PrismaService); await seedDatabase(db);
  });
  afterAll(async () => { await app.close(); });
  it('queues an institution registered without a phone for approval', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      role: 'UNIVERSITY', universityName: 'Test University', fullName: 'Test Registrar',
      email: 'local-university@example.test', password: 'UniversityTest!876',
    }).expect(201);
    expect(response.body.university.approvalStatus).toBe('PENDING');
    expect(response.body.user.status).toBe('PENDING');
  });

  it('requires a fee source for a combined fee, program, district and ownership filter', async () => {
    const cp=db.state.collegePrograms[0];
    const college=db.state.colleges.find(c=>c.id===cp.collegeId)!;
    const program=db.state.programs.find(p=>p.id===cp.programId)!;
    const fee=db.state.feeStructures.find(f=>f.collegeProgramId===cp.id)!;
    college.institutionType='Private'; db.bumpVersion();
    const lookup=()=>request(app.getHttpServer()).get('/api/v1/colleges').query({
      minFee:fee.totalEstimatedFee,maxFee:fee.totalEstimatedFee,institutionType:'Private',
      districtId:college.districtId,course:program.code,level:db.state.programLevels.find(l=>l.id===program.levelId)!.name,
    }).expect(200);
    expect((await lookup()).body.data).toEqual([]);
    const byBudget = await request(app.getHttpServer())
      .get('/api/v1/colleges')
      .query({ maxBudget: fee.totalEstimatedFee, course: program.code })
      .expect(200);
    expect(byBudget.body.data.map((c: { id: string }) => c.id)).toContain(college.id);
    fee.verifiedSourceUrl='https://campus.example/fees'; db.bumpVersion();
    expect((await lookup()).body.data.map((c:{id:string})=>c.id)).toContain(college.id);
  });
  it('limits comparison size, preserves order and protects student activity', async () => {
    const api=request(app.getHttpServer());
    const slugs=db.state.colleges.filter(c=>c.approvalStatus==='APPROVED').slice(0,5).map(c=>c.slug);
    const compare=(n:number)=>api.get('/api/v1/colleges/compare').query({slugs:slugs.slice(0,n).join(',')});
    await compare(1).expect(400); await compare(5).expect(400);
    expect((await compare(4).expect(200)).body.map((c:{slug:string})=>c.slug)).toEqual(slugs.slice(0,4));
    await api.get('/api/v1/student/colleges').expect(401).expect('Cache-Control',/no-store/);
    await api.get('/api/v1/colleges/unknown').expect(404).expect('Cache-Control',/no-store/);
    await api.get('/api/v1/colleges').expect(200).expect('Cache-Control',/public/);
    await api.get('/api/v1/colleges').set('Cookie','session=present').expect('Cache-Control',/no-store/);
  });
});
