import { z } from 'zod';
import { Body, Controller, Get, Post, Query, UsePipes } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  MatcherQueryInput,
  matcherQuerySchema,
  searchFilterQuerySchema,
  SearchFilterQuery,
} from '@collegenepal/shared';
import { SearchService, SuggestResult } from './search.service';
import { Public } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

@ApiTags('Search, Filter & Compare')
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Public()
  @Get('home')
  @ApiOperation({
    summary: 'Get homepage featured universities, colleges, popular programs, and platform stats',
  })
  getHomeData() {
    return this.searchService.getHomePageData();
  }

  @Public()
  @Get('suggest')
  @ApiOperation({
    summary: 'Instant grouped autocomplete across programs, colleges, and universities',
  })
  suggest(@Query('q', new ZodValidationPipe(z.string().trim().max(200).optional())) q?: string): SuggestResult {
    return this.searchService.suggestCatalog(q || '');
  }

  @Public()
  @Get('offerings')
  @ApiOperation({
    summary: 'Search and filter college program offerings with server-side pagination',
  })
  @UsePipes(new ZodValidationPipe(searchFilterQuerySchema))
  searchOfferings(@Query() query: SearchFilterQuery) {
    return this.searchService.searchOfferings(query);
  }

  @Public()
  @Get('compare')
  @ApiOperation({ summary: 'Compare up to 3 college programs side by side' })
  compare(@Query('ids', new ZodValidationPipe(z.string().max(200))) ids: string) {
    return this.searchService.compareOfferings(ids);
  }

  @Public()
  @Post('recommend')
  @ApiOperation({
    summary:
      'Smart Course & College Matcher — ranked recommendations by GPA, stream, budget, and preferences',
  })
  recommend(@Body(new ZodValidationPipe(matcherQuerySchema)) body: MatcherQueryInput) {
    return this.searchService.recommendOfferings(body);
  }
}

