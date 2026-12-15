import { Module } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { CollegesModule } from '../colleges/colleges.module';
import { ProgramsModule } from '../programs/programs.module';
import { UniversitiesModule } from '../universities/universities.module';

@Module({
  imports: [CollegesModule, ProgramsModule, UniversitiesModule],
  controllers: [SearchController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule {}

