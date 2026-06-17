import { Module } from '@nestjs/common';
import { QuizzesService } from './quizzes.service';
import { QuestionsService } from './questions.service';
import { QuestionAutoGraderService } from './question-auto-grader.service';
import { QuizzesController } from './quizzes.controller';

@Module({
  controllers: [QuizzesController],
  providers: [QuizzesService, QuestionsService, QuestionAutoGraderService],
  exports: [QuizzesService, QuestionsService, QuestionAutoGraderService],
})
export class QuizzesModule {}
