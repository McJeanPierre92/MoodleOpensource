import { Module } from '@nestjs/common';
import { CoursesService } from './courses.service';
import { CoursesController } from './courses.controller';
import { CategoriesService } from './categories.service';
import { CategoriesController } from './categories.controller';

@Module({
  controllers: [CoursesController, CategoriesController],
  providers: [CoursesService, CategoriesService],
  exports: [CoursesService, CategoriesService],
})
export class CoursesModule {}
