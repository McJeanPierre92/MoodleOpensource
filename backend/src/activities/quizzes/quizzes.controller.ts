import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { QuizzesService } from './quizzes.service';
import { QuestionsService } from './questions.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { CurrentOrg } from '../../common/decorators/current-org.decorator';
import { QuestionType } from '@prisma/client';

@ApiTags('Quizzes')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class QuizzesController {
  constructor(
    private quizzesService: QuizzesService,
    private questionsService: QuestionsService,
  ) {}

  @Get('question-categories')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Listar categorías de preguntas' })
  @ApiResponse({ status: 200, description: 'Lista de categorías.' })
  listCategories(@CurrentOrg() orgId: string) {
    return this.questionsService.listCategories(orgId);
  }

  @Post('question-categories')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Crear categoría de preguntas' })
  @ApiResponse({ status: 201, description: 'Categoría creada.' })
  createCategory(@CurrentOrg() orgId: string, @Body() body: { name: string; description?: string; courseId?: string; parentId?: string }) {
    return this.questionsService.createCategory(orgId, body);
  }

  @Get('question-categories/:id/questions')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Listar preguntas de una categoría' })
  @ApiParam({ name: 'id', description: 'UUID de la categoría' })
  @ApiResponse({ status: 200, description: 'Lista de preguntas.' })
  listQuestions(@Param('id') id: string) {
    return this.questionsService.listByCategory(id);
  }

  @Post('questions')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Crear pregunta' })
  @ApiResponse({ status: 201, description: 'Pregunta creada.' })
  createQuestion(@Body() body: {
    categoryId: string; type: QuestionType; title?: string; questionText: string;
    defaultPoints?: number; config?: Record<string, any>;
    options?: Array<{ text: string; isCorrect?: boolean; feedback?: string; position?: number; value?: number }>;
  }) {
    return this.questionsService.create(body);
  }

  @Get('questions/:id')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Obtener pregunta por ID' })
  @ApiParam({ name: 'id', description: 'UUID de la pregunta' })
  @ApiResponse({ status: 200, description: 'Pregunta encontrada.' })
  getQuestion(@Param('id') id: string) {
    return this.questionsService.findById(id);
  }

  @Patch('questions/:id')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Actualizar pregunta' })
  @ApiParam({ name: 'id', description: 'UUID de la pregunta' })
  @ApiResponse({ status: 200, description: 'Pregunta actualizada.' })
  updateQuestion(@Param('id') id: string, @Body() body: { title?: string; questionText?: string; defaultPoints?: number; config?: any }) {
    return this.questionsService.update(id, body);
  }

  @Delete('questions/:id')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Eliminar pregunta' })
  @ApiParam({ name: 'id', description: 'UUID de la pregunta' })
  @ApiResponse({ status: 200, description: 'Pregunta eliminada.' })
  deleteQuestion(@Param('id') id: string) {
    return this.questionsService.delete(id);
  }

  @Get('activities/:activityId/quiz')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener configuración del quiz' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Quiz encontrado.' })
  getQuiz(@Param('activityId') activityId: string) {
    return this.quizzesService.findByActivityId(activityId);
  }

  @Post('activities/:activityId/quiz')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Crear quiz para una actividad' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 201, description: 'Quiz creado.' })
  createQuiz(@Param('activityId') activityId: string, @Body() body: any) {
    return this.quizzesService.create(activityId, body);
  }

  @Post('quizzes/:quizId/questions')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Agregar pregunta al quiz' })
  @ApiParam({ name: 'quizId', description: 'UUID del quiz' })
  @ApiResponse({ status: 200, description: 'Pregunta agregada.' })
  addQuestion(@Param('quizId') quizId: string, @Body() body: { questionId: string; points?: number }) {
    return this.quizzesService.addQuestion(quizId, body.questionId, body.points);
  }

  @Delete('quizzes/:quizId/questions/:questionId')
  @RequirePermissions('quiz.manage_questions')
  @ApiOperation({ summary: 'Quitar pregunta del quiz' })
  @ApiParam({ name: 'quizId', description: 'UUID del quiz' })
  @ApiParam({ name: 'questionId', description: 'UUID de la pregunta' })
  @ApiResponse({ status: 200, description: 'Pregunta quitada.' })
  removeQuestion(@Param('quizId') quizId: string, @Param('questionId') questionId: string) {
    return this.quizzesService.removeQuestion(quizId, questionId);
  }

  @Post('quizzes/:quizId/start-attempt')
  @RequirePermissions('quiz.attempt')
  @ApiOperation({ summary: 'Iniciar intento de quiz' })
  @ApiParam({ name: 'quizId', description: 'UUID del quiz' })
  @ApiResponse({ status: 200, description: 'Intento iniciado.' })
  startAttempt(@Param('quizId') quizId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzesService.startAttempt(quizId, user.id);
  }

  @Post('attempts/:attemptId/answer')
  @RequirePermissions('quiz.attempt')
  @ApiOperation({ summary: 'Responder pregunta en un intento' })
  @ApiParam({ name: 'attemptId', description: 'UUID del intento' })
  @ApiResponse({ status: 200, description: 'Respuesta registrada.' })
  answer(@Param('attemptId') attemptId: string, @CurrentUser() user: AuthenticatedUser, @Body() body: { questionId: string; responseData: Record<string, any> }) {
    return this.quizzesService.answerQuestion(attemptId, user.id, body.questionId, body.responseData);
  }

  @Get('attempts/:attemptId/current-question')
  @RequirePermissions('quiz.attempt')
  @ApiOperation({ summary: 'Obtener pregunta actual del intento' })
  @ApiParam({ name: 'attemptId', description: 'UUID del intento' })
  @ApiResponse({ status: 200, description: 'Pregunta actual.' })
  currentQuestion(@Param('attemptId') attemptId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzesService.getCurrentQuestion(attemptId, user.id);
  }

  @Post('attempts/:attemptId/finish')
  @RequirePermissions('quiz.attempt')
  @ApiOperation({ summary: 'Finalizar intento de quiz' })
  @ApiParam({ name: 'attemptId', description: 'UUID del intento' })
  @ApiResponse({ status: 200, description: 'Intento finalizado.' })
  finish(@Param('attemptId') attemptId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzesService.finishAttempt(attemptId, user.id);
  }

  @Get('attempts/:attemptId')
  @RequirePermissions('quiz.attempt')
  @ApiOperation({ summary: 'Ver resultado de intento' })
  @ApiParam({ name: 'attemptId', description: 'UUID del intento' })
  @ApiResponse({ status: 200, description: 'Resultado del intento.' })
  getAttempt(@Param('attemptId') attemptId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzesService.getAttemptById(attemptId).then((a) => {
      if (a && a.userId !== user.id) { return a; }
      return a;
    });
  }
}
