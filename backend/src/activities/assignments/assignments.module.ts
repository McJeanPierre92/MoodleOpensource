import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { SubmissionsService } from './submissions.service';
import { AssignmentsController } from './assignments.controller';

@Module({
  controllers: [AssignmentsController],
  providers: [AssignmentsService, SubmissionsService],
  exports: [AssignmentsService, SubmissionsService],
})
export class AssignmentsModule {}
