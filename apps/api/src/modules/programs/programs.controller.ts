import { z } from 'zod';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  MAX_UPLOAD_SIZE_BYTES,
  createProgramSchema,
  createSubjectSchema,
  createTermSchema,
  programListQuerySchema, paginationQuerySchema,
  UserRole,
} from '@collegenepal/shared';
import { ProgramsService } from './programs.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

@ApiTags('Programs & Syllabus')
@Controller('programs')
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Public()
  @Get('levels')
  @ApiOperation({ summary: 'List configurable Program Levels (Diploma, Bachelor, Master, etc.)' })
  listLevels() {
    return this.programsService.listLevels();
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'List and filter university programs with pagination' })
  @UsePipes(new ZodValidationPipe(programListQuerySchema))
  listPrograms(@Query() query: any) {
    return this.programsService.listPrograms(query);
  }

  @Public()
  @Get(':idOrSlug/colleges')
  @ApiOperation({
    summary: 'Paginated list of colleges teaching a program (with search & sort)',
  })
  listProgramColleges(
    @Param('idOrSlug') idOrSlug: string,
    @Query(new ZodValidationPipe(paginationQuerySchema.partial())) query: any,
  ) {
    return this.programsService.listProgramColleges(idOrSlug, query);
  }

  @Public()
  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get program details with complete Yearly/Semester syllabus tree' })
  getProgram(@Param('idOrSlug') idOrSlug: string) {
    return this.programsService.getProgramWithSyllabus(idOrSlug);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new program scoped to a university' })
  createProgram(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createProgramSchema)) body: any,
  ) {
    return this.programsService.createProgram(user, body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a program (University owner or Admin)' })
  updateProgram(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createProgramSchema.partial())) body: any,
  ) {
    return this.programsService.updateProgram(user, id, body);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soft-delete a program' })
  deleteProgram(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.programsService.deleteProgram(user, id);
  }

  @Post(':id/terms')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a Year or Semester term to a program syllabus' })
  addTerm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') programId: string,
    @Body(new ZodValidationPipe(createTermSchema)) body: any,
  ) {
    return this.programsService.addTerm(user, programId, body);
  }

  @Post('terms/:termId/subjects')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a subject to a syllabus term' })
  addSubject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('termId') termId: string,
    @Body(new ZodValidationPipe(createSubjectSchema)) body: any,
  ) {
    return this.programsService.addSubject(user, termId, body);
  }

  @Patch('subjects/:subjectId')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update or reorder a syllabus subject' })
  updateSubject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('subjectId') subjectId: string,
    @Body(new ZodValidationPipe(createSubjectSchema.partial())) body: any,
  ) {
    return this.programsService.updateSubject(user, subjectId, body);
  }

  @Delete('subjects/:subjectId')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a syllabus subject' })
  deleteSubject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('subjectId') subjectId: string,
  ) {
    return this.programsService.deleteSubject(user, subjectId);
  }

  @Post(':id/syllabus/import')
  @Roles(UserRole.ADMIN, UserRole.UNIVERSITY)
  @ApiBearerAuth()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_SIZE_BYTES, files: 1 } }))
  @ApiOperation({ summary: 'Bulk import syllabus via CSV/Excel file or JSON rows with preview (dryRun)' })
  bulkImportSyllabus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') programId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body(new ZodValidationPipe(z.object({
      csvText: z.string().optional(), rows: z.array(z.record(z.unknown())).max(5000).optional(),
      dryRun: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
      replaceExisting: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
    }))) body: any,
  ) {
    if (file) {
      const isCsv = /\.csv$/i.test(file.originalname) && !file.buffer.includes(0);
      const isExcel = /\.xlsx$/i.test(file.originalname) && file.buffer.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4]));
      const isLegacyExcel = /\.xls$/i.test(file.originalname) && file.buffer.subarray(0, 8).equals(Buffer.from([208, 207, 17, 224, 161, 177, 26, 225]));
      if (!file.size || !(isCsv || isExcel || isLegacyExcel)) throw new BadRequestException('Upload a CSV, XLS, or XLSX syllabus file.');
    }
    return this.programsService.bulkImportSyllabus(user, programId, {
      fileBuffer: file?.buffer,
      csvText: body?.csvText,
      rows: body?.rows,
      dryRun: body?.dryRun === true || body?.dryRun === 'true',
      replaceExisting: body?.replaceExisting === true || body?.replaceExisting === 'true',
    });
  }
}

