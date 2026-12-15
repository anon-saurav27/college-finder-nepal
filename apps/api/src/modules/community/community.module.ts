import { ConflictException as DuplicateReview } from '@nestjs/common';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AnswerQuestionInput,
  answerQuestionSchema,
  ApprovalStatus,
  CreateInquiryMessageInput,
  createInquiryMessageSchema,
  CreateQuestionInput,
  createQuestionSchema,
  CreateReviewInput,
  createReviewSchema,
  UserRole,
} from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

@Injectable()
export class CommunityService {
  constructor(private readonly prisma: PrismaService) {}

  private resolveCollege(idOrSlug: string) {
    const col = this.prisma.state.colleges.find(
      (c) =>
        !c.deletedAt &&
        c.approvalStatus === ApprovalStatus.APPROVED &&
        (c.id === idOrSlug || c.slug === idOrSlug),
    );
    if (!col) throw new NotFoundException('College not found');
    return col;
  }

  getCollegeReviews(collegeIdOrSlug: string) {
    const college = this.resolveCollege(collegeIdOrSlug);
    const reviews = this.prisma.state.collegeReviews
      .filter((r) => r.collegeId === college.id && !r.isHidden)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const count = reviews.length;
    const avg = (pick: (r: (typeof reviews)[number]) => number) =>
      count > 0
        ? Number((reviews.reduce((sum, r) => sum + pick(r), 0) / count).toFixed(1))
        : 0;

    return {
      summary: {
        count,
        averageOverall: avg((r) => r.overallRating),
        academics: avg((r) => r.academicsRating),
        infrastructure: avg((r) => r.infrastructureRating),
        placements: avg((r) => r.placementsRating),
        value: avg((r) => r.valueRating),
        campusLife: avg((r) => r.campusLifeRating),
      },
      reviews,
    };
  }

  createReview(actor: AuthenticatedUser, collegeIdOrSlug: string, input: CreateReviewInput) {
    const college = this.resolveCollege(collegeIdOrSlug);
    const user = this.prisma.state.users.find((u) => u.id === actor.sub);
    if (this.prisma.state.collegeReviews.some(r => r.collegeId === college.id && r.userId === actor.sub && !r.isHidden)) {
      throw new DuplicateReview('You have already reviewed this college');
    }
    const overall = Number(
      (
        (input.academicsRating +
          input.infrastructureRating +
          input.placementsRating +
          input.valueRating +
          input.campusLifeRating) /
        5
      ).toFixed(1),
    );
    const now = new Date();
    const review = {
      id: this.prisma.uuid(),
      collegeId: college.id,
      userId: actor.sub,
      authorName: user?.fullName || actor.email,
      programAttended: input.programAttended || null,
      graduationYear: input.graduationYear ?? null,
      academicsRating: input.academicsRating,
      infrastructureRating: input.infrastructureRating,
      placementsRating: input.placementsRating,
      valueRating: input.valueRating,
      campusLifeRating: input.campusLifeRating,
      overallRating: overall,
      title: input.title,
      comment: input.comment,
      isVerified: false,
      allowFeature: input.allowFeature === true, featured: false, reported: false,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    };

    this.prisma.state.collegeReviews.push(review);
    this.prisma.persistToDisk();
    return {
      review,
      summary: this.getCollegeReviews(college.id).summary,
    };
  }

  moderationQueue() {
    return this.prisma.state.collegeReviews.filter(r => !r.isHidden && (r.reported || r.allowFeature))
      .map(r => ({id:r.id, title:r.title, comment:r.comment, collegeId:r.collegeId, reported:r.reported, featured:r.featured, allowFeature:r.allowFeature}));
  }

  moderate(id: string, action: 'report' | 'feature' | 'unfeature' | 'dismiss') {
    const review = this.prisma.state.collegeReviews.find(r => r.id === id && !r.isHidden);
    if (!review) throw new NotFoundException('Review not found');
    if (action === 'report') { review.reported = true; review.featured = false; }
    if (action === 'dismiss') review.reported = false;
    if (action === 'unfeature') review.featured = false;
    if (action === 'feature') {
      if (!review.allowFeature || review.reported) throw new ForbiddenException('Consent and moderation required');
      review.featured = true;
    }
    this.prisma.persistToDisk();
    return {updated:true};
  }

  deleteReview(actor: AuthenticatedUser, reviewId: string) {
    const review = this.prisma.state.collegeReviews.find(
      (r) => r.id === reviewId && !r.isHidden,
    );
    if (!review) throw new NotFoundException('Review not found');
    if (actor.role !== UserRole.ADMIN && review.userId !== actor.sub) {
      throw new ForbiddenException('You can only remove your own review.');
    }
    review.isHidden = true;
    review.updatedAt = new Date();
    this.prisma.persistToDisk();
    return { deleted: true, id: review.id };
  }

  getCollegeQuestions(collegeIdOrSlug: string) {
    const college = this.resolveCollege(collegeIdOrSlug);
    return this.prisma.state.collegeQuestions
      .filter((q) => q.collegeId === college.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  createQuestion(actor: AuthenticatedUser, collegeIdOrSlug: string, input: CreateQuestionInput) {
    const college = this.resolveCollege(collegeIdOrSlug);
    const user = this.prisma.state.users.find((u) => u.id === actor.sub);
    const now = new Date();
    const record = {
      id: this.prisma.uuid(),
      collegeId: college.id,
      userId: actor.sub,
      authorName: user?.fullName || actor.email,
      question: input.question,
      answer: null,
      answeredByName: null,
      answeredByRole: null,
      answeredAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.prisma.state.collegeQuestions.push(record);
    this.prisma.persistToDisk();
    return record;
  }

  answerQuestion(actor: AuthenticatedUser, questionId: string, input: AnswerQuestionInput) {
    const q = this.prisma.state.collegeQuestions.find((item) => item.id === questionId);
    if (!q) throw new NotFoundException('Question not found');

    if (actor.role === UserRole.COLLEGE) {
      if (actor.collegeId !== q.collegeId) {
        throw new ForbiddenException(
          'Object-level authorization denied: Colleges can only answer questions for their own campus.',
        );
      }
      const owned = this.prisma.state.colleges.find((c) => c.id === q.collegeId);
      if (!owned || owned.deletedAt || owned.approvalStatus !== ApprovalStatus.APPROVED) {
        throw new ForbiddenException(
          'Your college account is soft-deleted or pending administrator approval.',
        );
      }
    }
    if (actor.role === UserRole.UNIVERSITY) {
      const uni = this.prisma.state.universities.find((u) => u.id === actor.universityId);
      if (!uni || uni.deletedAt || uni.approvalStatus !== ApprovalStatus.APPROVED) {
        throw new ForbiddenException(
          'Your university account is soft-deleted or pending administrator approval.',
        );
      }
      const col = this.prisma.state.colleges.find((c) => c.id === q.collegeId && !c.deletedAt);
      if (!col || col.universityId !== actor.universityId) {
        throw new ForbiddenException('You can only answer questions for affiliated colleges.');
      }
    }

    const user = this.prisma.state.users.find((u) => u.id === actor.sub);
    const now = new Date();
    q.answer = input.answer;
    q.answeredByName = user?.fullName || actor.email;
    q.answeredByRole = actor.role;
    q.answeredAt = now;
    q.updatedAt = now;

    this.prisma.persistToDisk();
    return q;
  }

  listMyInquiries(actor: AuthenticatedUser) {
    const mine = this.prisma.state.inquiryMessages
      .filter((m) => m.studentUserId === actor.sub)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    const byCollege = new Map<string, any>();
    for (const msg of mine) {
      if (!byCollege.has(msg.collegeId)) {
        const college = this.prisma.state.colleges.find((c) => c.id === msg.collegeId);
        byCollege.set(msg.collegeId, {
          collegeId: msg.collegeId,
          collegeName: college?.name || 'College',
          collegeSlug: college?.slug || '',
          messages: [],
        });
      }
      byCollege.get(msg.collegeId).messages.push(msg);
    }
    return Array.from(byCollege.values());
  }

  getCollegeInquiryThreads(actor: AuthenticatedUser, collegeIdOrSlug: string) {
    const college = this.resolveCollege(collegeIdOrSlug);

    if (actor.role === UserRole.USER) {
      const messages = this.prisma.state.inquiryMessages
        .filter((m) => m.collegeId === college.id && m.studentUserId === actor.sub)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      return {
        collegeId: college.id,
        collegeName: college.name,
        threads: [{ studentUserId: actor.sub, messages }],
      };
    }

    if (actor.role === UserRole.COLLEGE && actor.collegeId !== college.id) {
      throw new ForbiddenException(
        'Object-level authorization denied: You can only access inquiry threads for your own college.',
      );
    }

    const threadMap = new Map<string, { studentUserId: string; studentName: string; messages: any[] }>();
    const all = this.prisma.state.inquiryMessages
      .filter((m) => m.collegeId === college.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    for (const msg of all) {
      if (!threadMap.has(msg.studentUserId)) {
        const stUser = this.prisma.state.users.find((u) => u.id === msg.studentUserId);
        threadMap.set(msg.studentUserId, {
          studentUserId: msg.studentUserId,
          studentName: stUser?.fullName || msg.senderName,
          messages: [],
        });
      }
      threadMap.get(msg.studentUserId)!.messages.push(msg);
    }

    return {
      collegeId: college.id,
      collegeName: college.name,
      threads: Array.from(threadMap.values()),
    };
  }

  postInquiryMessage(
    actor: AuthenticatedUser,
    collegeIdOrSlug: string,
    input: CreateInquiryMessageInput,
  ) {
    const college = this.resolveCollege(collegeIdOrSlug);

    let studentUserId = actor.sub;
    if (actor.role === UserRole.COLLEGE || actor.role === UserRole.ADMIN) {
      if (actor.role === UserRole.COLLEGE && actor.collegeId !== college.id) {
        throw new ForbiddenException(
          'Object-level authorization denied: Colleges can only reply inside their own inquiry inbox.',
        );
      }
      if (!input.studentUserId) {
        throw new BadRequestException('studentUserId is required when replying as a college or admin');
      }
      studentUserId = input.studentUserId;
    }

    const sender = this.prisma.state.users.find((u) => u.id === actor.sub);
    const msg = {
      id: this.prisma.uuid(),
      collegeId: college.id,
      studentUserId,
      senderUserId: actor.sub,
      senderName: sender?.fullName || actor.email,
      senderRole: actor.role,
      body: input.body,
      createdAt: new Date(),
    };
    this.prisma.state.inquiryMessages.push(msg);
    this.prisma.persistToDisk();
    return msg;
  }
}

@ApiTags('Reviews, Q&A & Inquiry Chat')
@Controller('community')
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  @Public()
  @Get('colleges/:collegeId/reviews')
  @ApiOperation({ summary: 'Get multi-axis verified ratings summary and student reviews for a college' })
  getReviews(@Param('collegeId') collegeId: string) {
    return this.communityService.getCollegeReviews(collegeId);
  }

  @Post('colleges/:collegeId/reviews')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Post a multi-axis verified student review for a college' })
  createReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeId') collegeId: string,
    @Body(new ZodValidationPipe(createReviewSchema)) body: CreateReviewInput,
  ) {
    return this.communityService.createReview(user, collegeId, body);
  }

  @Get('reviews/moderation')
  @Roles(UserRole.ADMIN)
  moderationQueue() { return this.communityService.moderationQueue(); }

  @Post('reviews/:id/report')
  @Roles(UserRole.USER)
  report(@Param('id') id: string) { return this.communityService.moderate(id, 'report'); }

  @Post('reviews/:id/editorial')
  @Roles(UserRole.ADMIN)
  editorial(@Param('id') id: string, @Body('action') action: string) {
    if (action !== 'feature' && action !== 'unfeature' && action !== 'dismiss') throw new BadRequestException('Invalid editorial action');
    return this.communityService.moderate(id, action);
  }

  @Delete('reviews/:id')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove own review (or moderate as Admin)' })
  deleteReview(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.communityService.deleteReview(user, id);
  }

  @Public()
  @Get('colleges/:collegeId/questions')
  @ApiOperation({ summary: 'Get Q&A questions and official college answers' })
  getQuestions(@Param('collegeId') collegeId: string) {
    return this.communityService.getCollegeQuestions(collegeId);
  }

  @Post('colleges/:collegeId/questions')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Ask a public admission question to a college' })
  createQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeId') collegeId: string,
    @Body(new ZodValidationPipe(createQuestionSchema)) body: CreateQuestionInput,
  ) {
    return this.communityService.createQuestion(user, collegeId, body);
  }

  @Patch('questions/:id/answer')
  @Roles(UserRole.COLLEGE, UserRole.UNIVERSITY, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Post an official college/university answer to a student question' })
  answerQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(answerQuestionSchema)) body: AnswerQuestionInput,
  ) {
    return this.communityService.answerQuestion(user, id, body);
  }

  @Get('inquiries/me')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List student inquiry chat threads grouped by college' })
  listMyInquiries(@CurrentUser() user: AuthenticatedUser) {
    return this.communityService.listMyInquiries(user);
  }

  @Get('inquiries/college/:collegeId')
  @Roles(UserRole.USER, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get student or college inquiry chat threads' })
  getCollegeThreads(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeId') collegeId: string,
  ) {
    return this.communityService.getCollegeInquiryThreads(user, collegeId);
  }

  @Post('inquiries/college/:collegeId')
  @Roles(UserRole.USER, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send an inquiry chat message between student and college counselor' })
  postMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeId') collegeId: string,
    @Body(new ZodValidationPipe(createInquiryMessageSchema)) body: CreateInquiryMessageInput,
  ) {
    return this.communityService.postInquiryMessage(user, collegeId, body);
  }
}

@Module({
  controllers: [CommunityController],
  providers: [CommunityService],
  exports: [CommunityService],
})
export class CommunityModule {}
