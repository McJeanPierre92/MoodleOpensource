import { Module } from '@nestjs/common';
import { GradebookService } from './gradebook.service';
import { GradeCalculatorService } from './grade-calculator.service';
import { GradebookController } from './gradebook.controller';
import { GradebookEventsListener } from './gradebook-events.listener';

@Module({
  controllers: [GradebookController],
  providers: [GradebookService, GradeCalculatorService, GradebookEventsListener],
  exports: [GradebookService, GradeCalculatorService],
})
export class GradebookModule {}
