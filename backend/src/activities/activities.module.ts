import { Module } from '@nestjs/common';
import { ActivitiesService } from './activities.service';
import { ActivitiesController } from './activities.controller';
import { SectionsService } from './sections.service';
import { SectionsController } from './sections.controller';
import { ResourcesService } from './resources.service';
import { ResourcesController } from './resources.controller';
import { AssignmentsModule } from './assignments/assignments.module';
import { QuizzesModule } from './quizzes/quizzes.module';
import { LessonsModule } from './lessons/lessons.module';
import { ScormModule } from './scorm/scorm.module';
import { ForumsModule } from './forums/forums.module';

@Module({
  imports: [AssignmentsModule, QuizzesModule, LessonsModule, ScormModule, ForumsModule],
  controllers: [
    ActivitiesController,
    SectionsController,
    ResourcesController,
  ],
  providers: [ActivitiesService, SectionsService, ResourcesService],
  exports: [ActivitiesService, SectionsService, ResourcesService, AssignmentsModule, QuizzesModule, LessonsModule, ScormModule, ForumsModule],
})
export class ActivitiesModule {}
