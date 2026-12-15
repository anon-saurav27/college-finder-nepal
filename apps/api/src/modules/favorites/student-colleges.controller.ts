import { Controller, Get, Param, Put, Body, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { ApprovalStatus, UserRole } from '@collegenepal/shared';
import { CurrentUser, AuthenticatedUser, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';

const activitySchema = z.object({ saved: z.boolean().optional(), interested: z.boolean().optional(), viewed: z.literal(true).optional() })
  .strict().refine(value => Object.keys(value).length > 0);

@Controller('student/colleges')
@Roles(UserRole.USER)
export class StudentCollegesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() actor: AuthenticatedUser) {
    const colleges = this.prisma.getCatalogIndex().collegeById;
    return this.prisma.state.studentCollegeActivity.filter(row => row.userId === actor.sub).flatMap(row => {
      const college = colleges.get(row.collegeId);
      return college && !college.deletedAt && college.approvalStatus === ApprovalStatus.APPROVED
        ? [{ collegeId: college.id, name: college.name, slug: college.slug, saved: row.saved, interested: row.interested, lastViewedAt: row.lastViewedAt }]
        : [];
    }).sort((a, b) => (b.lastViewedAt?.getTime() || 0) - (a.lastViewedAt?.getTime() || 0));
  }

  @Put(':id')
  async update(@CurrentUser() actor: AuthenticatedUser, @Param('id') collegeId: string,
    @Body(new ZodValidationPipe(activitySchema)) input: z.infer<typeof activitySchema>) {
    const college = this.prisma.getCatalogIndex().collegeById.get(collegeId);
    if (!college || college.deletedAt || college.approvalStatus !== ApprovalStatus.APPROVED) throw new NotFoundException();
    const rows = this.prisma.state.studentCollegeActivity;
    let row = rows.find(r => r.userId === actor.sub && r.collegeId === collegeId);
    if (!row) {
      row = { id: this.prisma.uuid(), collegeId, userId: actor.sub, saved: false, interested: false, lastViewedAt: null };
      rows.push(row);
    }
    if (input.saved !== undefined) row.saved = input.saved;
    if (input.interested !== undefined) row.interested = input.interested;
    if (input.viewed) row.lastViewedAt = new Date();
    this.prisma.persistToDisk();
    await this.prisma.flush();
    return { collegeId, saved: row.saved, interested: row.interested, lastViewedAt: row.lastViewedAt };
  }
}
