import { z } from 'zod';
import {
  Body,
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
  AffiliationStatus, ApprovalStatus, paginationQuerySchema,
  universityListQuerySchema,
  updateUniversityProfileSchema,
  UserRole,
} from '@collegenepal/shared';
import { UniversitiesService } from './universities.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

const createUniversitySchema = updateUniversityProfileSchema.extend({
  name: z.string().trim().min(3).max(200), approvalStatus: z.nativeEnum(ApprovalStatus).optional(),
});

@ApiTags('Universities')
@Controller('universities')
export class UniversitiesController {
  constructor(private readonly universitiesService: UniversitiesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List approved universities with search, filtration and pagination' })
  @UsePipes(new ZodValidationPipe(universityListQuerySchema))
  listPublic(@Query() query: any) {
    return this.universitiesService.listPublic(query);
  }

  @Get('me/profile')
  @Roles(UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated University profile' })
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.universitiesService.getMyUniversity(user);
  }

  @Post('me/restore-request')
  @Roles(UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit restore & administrator approval request for soft-deleted university' })
  requestRestore(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(z.object({ reason: z.string().trim().max(1000).optional() })))
    body: { reason?: string },
  ) {
    return this.universitiesService.submitRestoreRequest(user, body?.reason);
  }

  @Public()
  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get university detail, programs, and affiliated colleges' })
  getDetail(@Param('idOrSlug') idOrSlug: string) {
    return this.universitiesService.getByIdOrSlug(idOrSlug);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a university directly (Admin only)' })
  createUniversity(@Body(new ZodValidationPipe(createUniversitySchema)) body: any) {
    return this.universitiesService.createByAdmin(body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update university profile (own university or Admin)' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUniversityProfileSchema)) body: any,
  ) {
    return this.universitiesService.updateProfile(user, id, body);
  }

  @Get(':id/colleges')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List colleges affiliated with this university' })
  listAffiliatedColleges(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query(new ZodValidationPipe(paginationQuerySchema.partial().extend({ status: z.nativeEnum(AffiliationStatus).optional() }))) query: any,
  ) {
    return this.universitiesService.listAffiliatedColleges(user, id, query);
  }

  @Patch(':id/colleges/:collegeId/affiliation')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve or reject college affiliation request' })
  updateAffiliation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('collegeId') collegeId: string,
    @Body('affiliationStatus') affiliationStatus: AffiliationStatus,
  ) {
    return this.universitiesService.updateCollegeAffiliationStatus(
      user,
      id,
      collegeId,
      affiliationStatus,
    );
  }
}

