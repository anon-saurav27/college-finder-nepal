import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { StudentCollegesController } from './student-colleges.controller';
import {
  ConflictException,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  Controller,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MAX_PAGINATION_LIMIT, paginationQuerySchema } from '@collegenepal/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CollegesModule } from '../colleges/colleges.module';
import { CollegesService } from '../colleges/colleges.service';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators';

@Injectable()
export class FavoritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly collegesService: CollegesService,
  ) {}

  listMyFavorites(userId: string, query: { page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 12)));

    const favs = this.prisma.state.favorites
      .filter((f) => f.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = favs.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const data = favs.slice((page - 1) * limit, page * limit).map((f) => ({
      id: f.id,
      collegeProgramId: f.collegeProgramId,
      createdAt: f.createdAt,
      offering: this.collegesService.getCollegeProgramDetail(f.collegeProgramId),
    }));

    return {
      data,
      meta: { page, limit, total, totalPages },
    };
  }

  async addFavorite(userId: string, collegeProgramId: string) {
    const cp = this.prisma.state.collegePrograms.find((c) => c.id === collegeProgramId);
    if (!cp) throw new NotFoundException('College program offering not found');

    const existing = this.prisma.state.favorites.find(
      (f) => f.userId === userId && f.collegeProgramId === collegeProgramId,
    );
    if (existing) {
      throw new ConflictException('Program is already in your favourites');
    }

    const fav = {
      id: this.prisma.uuid(),
      userId,
      collegeProgramId,
      createdAt: new Date(),
    };
    this.prisma.state.favorites.push(fav);
    this.prisma.persistToDisk();
    await this.prisma.flush();
    return fav;
  }

  async removeFavorite(userId: string, collegeProgramId: string) {
    const idx = this.prisma.state.favorites.findIndex(
      (f) => f.userId === userId && f.collegeProgramId === collegeProgramId,
    );
    if (idx === -1) {
      throw new NotFoundException('Favourite entry not found');
    }
    this.prisma.state.favorites.splice(idx, 1);
    this.prisma.persistToDisk();
    await this.prisma.flush();
    return { message: 'Removed from favourites' };
  }
}

@ApiTags('Favorites / Shortlist')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  @ApiOperation({ summary: 'List authenticated user saved/favourite college programs' })
  listMyFavorites(@CurrentUser() user: AuthenticatedUser, @Query(new ZodValidationPipe(paginationQuerySchema.partial())) query: any) {
    return this.favoritesService.listMyFavorites(user.sub, query);
  }

  @Post(':collegeProgramId')
  @ApiOperation({ summary: 'Add a college program to favourites' })
  addFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeProgramId') collegeProgramId: string,
  ) {
    return this.favoritesService.addFavorite(user.sub, collegeProgramId);
  }

  @Delete(':collegeProgramId')
  @ApiOperation({ summary: 'Remove a college program from favourites' })
  removeFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('collegeProgramId') collegeProgramId: string,
  ) {
    return this.favoritesService.removeFavorite(user.sub, collegeProgramId);
  }
}

@Module({
  imports: [CollegesModule],
  controllers: [FavoritesController, StudentCollegesController],
  providers: [FavoritesService],
  exports: [FavoritesService],
})
export class FavoritesModule {}
