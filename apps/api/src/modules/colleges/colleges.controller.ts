import { z } from 'zod';
import {
  Body,
  ForbiddenException,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApprovalStatus, AffiliationStatus,
  collegeListQuerySchema, scholarshipEstimateSchema, ScholarshipEstimateInput,
  createCollegeProgramSchema,
  updateCollegeProfileSchema,
  updateCollegeProgramSchema,
  UserRole,
} from '@collegenepal/shared';
import { CollegesService } from './colleges.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

const createCollegeSchema = updateCollegeProfileSchema.extend({
  name:z.string().trim().min(3).max(200), universityId:z.string().uuid(),
  approvalStatus:z.nativeEnum(ApprovalStatus).optional(), affiliationStatus:z.nativeEnum(AffiliationStatus).optional(),
});
const imageSchema = z.object({url:z.string().url().regex(/^https?:\/\//i).max(2048), caption:z.string().trim().max(240).optional(), sortOrder:z.number().int().nonnegative().optional()});

@ApiTags('Colleges & Offerings')
@Controller('colleges')
export class CollegesController {
  constructor(private readonly collegesService: CollegesService) {}

  @Public()
  @Get('locations')
  @ApiOperation({ summary: 'Get Nepal Provinces, Districts, and Cities hierarchy' })
  getLocations() {
    return this.collegesService.getLocationsHierarchy();
  }

  @Public()
  @Get('offerings/:collegeProgramId')
  @ApiOperation({
    summary: 'Get full College-Program offering detail (fees, scholarships, syllabus, Apply Here info)',
  })
  getCollegeProgramDetail(@Param('collegeProgramId') collegeProgramId: string) {
    return this.collegesService.getCollegeProgramDetail(collegeProgramId, {publicOnly:true});
  }

  @Public()
  @Get('offerings/:collegeProgramId/estimate')
  estimateFees(
    @Param('collegeProgramId') id: string,
    @Query(new ZodValidationPipe(scholarshipEstimateSchema)) query: ScholarshipEstimateInput,
  ) {
    return this.collegesService.estimateFees(id, query);
  }

  @Get('me/profile')
  @Roles(UserRole.COLLEGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated College profile and offerings' })
  getMyCollege(@CurrentUser() user: AuthenticatedUser) {
    return this.collegesService.getMyCollege(user);
  }

  @Post('me/restore-request')
  @Roles(UserRole.COLLEGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit restore & administrator approval request for soft-deleted college' })
  requestRestore(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(z.object({ reason: z.string().trim().max(1000).optional() })))
    body: { reason?: string },
  ) {
    return this.collegesService.submitRestoreRequest(user, body?.reason);
  }

  @Public()
  @Get('map')
  @ApiOperation({ summary: 'List geo-coded approved colleges for Interactive Map Explorer' })
  listForMap(@Query(new ZodValidationPipe(collegeListQuerySchema.pick({
    q: true, province: true, accreditation: true, hostelAvailable: true,
  }))) query: any) {
    return this.collegesService.listForMap(query);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'List and filter approved colleges with pagination' })
  @UsePipes(new ZodValidationPipe(collegeListQuerySchema))
  listPublic(@Query() query: any) {
    return this.collegesService.listPublic(query);
  }

  @Public()
  @Get('compare')
  @ApiOperation({ summary: 'Compare two to four public colleges by slug' })
  compare(@Query('slugs') slugs?: string) {
    return this.collegesService.compareColleges(typeof slugs === 'string' ? slugs.split(',').filter(Boolean) : []);
  }

  @Public()
  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get college detail page with offerings, hostel, gallery, FAQs' })
  getDetail(@Param('idOrSlug') idOrSlug: string, @Query('includeSyllabus', new ZodValidationPipe(z.enum(['true', 'false']).optional())) includeSyllabus?: string) {
    return this.collegesService.getByIdOrSlug(idOrSlug, false, includeSyllabus !== 'false');
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a college directly (Admin only)' })
  createCollege(@Body(new ZodValidationPipe(createCollegeSchema)) body: any) {
    return this.collegesService.createByAdmin(body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.COLLEGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update college profile, hostel, facilities, and FAQs' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') collegeId: string,
    @Body() body: any,
  ) {
    if (Object.prototype.hasOwnProperty.call(body || {}, 'universityId') && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('IMMUTABLE_AFFILIATION: Only administrators can change affiliation');
    }
    const validated = new ZodValidationPipe(updateCollegeProfileSchema.extend({ universityId: z.string().uuid().optional() })).transform(body, {
      type: 'body',
    });
    return this.collegesService.updateProfile(user, collegeId, {
      ...validated,
      ...(user.role === UserRole.ADMIN && body?.universityId
        ? { universityId: body.universityId }
        : {}),
    });
  }

  @Post(':id/images')
  @Roles(UserRole.ADMIN, UserRole.COLLEGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add image to college gallery' })
  addGalleryImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') collegeId: string,
    @Body(new ZodValidationPipe(imageSchema)) body: { url: string; caption?: string; sortOrder?: number },
  ) {
    return this.collegesService.addGalleryImage(user, collegeId, body);
  }

  @Get(':id/eligible-programs')
  @Roles(UserRole.ADMIN, UserRole.COLLEGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List programs from the college affiliated university eligible for selection' })
  listEligiblePrograms(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') collegeId: string,
  ) {
    return this.collegesService.listEligibleUniversityPrograms(user, collegeId);
  }

  @Post(':id/programs')
  @Roles(UserRole.ADMIN, UserRole.COLLEGE)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Select a program from affiliated university and configure fees/scholarships/seats',
  })
  createOffering(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') collegeId: string,
    @Body(new ZodValidationPipe(createCollegeProgramSchema)) body: any,
  ) {
    return this.collegesService.createCollegeProgramOffering(user, collegeId, body);
  }

  @Patch(':id/programs/:collegeProgramId')
  @Roles(UserRole.ADMIN, UserRole.COLLEGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update college-specific offering details, fees, or scholarships' })
  updateOffering(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') collegeId: string,
    @Param('collegeProgramId') collegeProgramId: string,
    @Body(new ZodValidationPipe(updateCollegeProgramSchema)) body: any,
  ) {
    return this.collegesService.updateCollegeProgramOffering(
      user,
      collegeId,
      collegeProgramId,
      body,
    );
  }
}
