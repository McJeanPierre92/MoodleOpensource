import { Controller, Get, Query, UseGuards, Res } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import type { Response } from 'express';

@ApiTags('Calendar')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CalendarController {
  constructor(private prisma: PrismaService) {}

  @Get('calendar')
  @ApiOperation({ summary: 'Obtener eventos del calendario del usuario' })
  @ApiQuery({ name: 'from', required: false }) @ApiQuery({ name: 'to', required: false })
  @ApiResponse({ status: 200, description: 'Lista de eventos ordenados por fecha.' })
  async getEvents(@CurrentUser() user: AuthenticatedUser, @Query('from') from?: string, @Query('to') to?: string) {
    const fromDate = from ? new Date(from) : new Date();
    const toDate = to ? new Date(to) : new Date(Date.now() + 90 * 24 * 3600 * 1000);
    const enrollments = await this.prisma.enrollment.findMany({ where: { userId: user.id, status: 'ACTIVE' }, select: { courseId: true } });
    const courseIds = enrollments.map((e) => e.courseId);
    const assignments = await this.prisma.assignment.findMany({ where: { activity: { courseId: { in: courseIds } }, dueDate: { gte: fromDate, lte: toDate } }, include: { activity: { select: { id: true, title: true, courseId: true } } } });
    const quizzes = await this.prisma.quiz.findMany({ where: { activity: { courseId: { in: courseIds } }, OR: [{ openQuizFrom: { gte: fromDate, lte: toDate } }, { closeQuizAt: { gte: fromDate, lte: toDate } }] }, include: { activity: { select: { id: true, title: true, courseId: true } } } });
    const courses = await this.prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, fullName: true, startDate: true, endDate: true } });
    const events: any[] = [];
    for (const a of assignments) { events.push({ type: 'assignment_due', title: a.activity.title, date: a.dueDate, courseId: a.activity.courseId, activityId: a.activity.id, link: `/courses/${a.activity.courseId}/assignments/${a.activity.id}` }); }
    for (const q of quizzes) {
      if (q.openQuizFrom && q.openQuizFrom >= fromDate && q.openQuizFrom <= toDate) { events.push({ type: 'quiz_opens', title: q.activity.title, date: q.openQuizFrom, courseId: q.activity.courseId, activityId: q.activity.id, link: `/courses/${q.activity.courseId}/quizzes/${q.activity.id}` }); }
      if (q.closeQuizAt && q.closeQuizAt >= fromDate && q.closeQuizAt <= toDate) { events.push({ type: 'quiz_closes', title: q.activity.title, date: q.closeQuizAt, courseId: q.activity.courseId, activityId: q.activity.id, link: `/courses/${q.activity.courseId}/quizzes/${q.activity.id}` }); }
    }
    for (const c of courses) {
      if (c.startDate && c.startDate >= fromDate && c.startDate <= toDate) { events.push({ type: 'course_start', title: c.fullName, date: c.startDate, courseId: c.id }); }
      if (c.endDate && c.endDate >= fromDate && c.endDate <= toDate) { events.push({ type: 'course_end', title: c.fullName, date: c.endDate, courseId: c.id }); }
    }
    return events.sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  @Get('calendar/ical')
  @ApiOperation({ summary: 'Exportar eventos del calendario a iCal' })
  @ApiResponse({ status: 200, description: 'Archivo iCal descargable.' })
  async getICal(@CurrentUser() user: AuthenticatedUser, @Res() res: Response) {
    const events = await this.getEvents(user, undefined, undefined);
    const lines: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moodle OpenSource//Calendar//ES', 'CALSCALE:GREGORIAN'];
    for (const ev of events) { const date = new Date(ev.date); const dateStr = date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'; lines.push('BEGIN:VEVENT', `UID:${ev.type}-${ev.activityId || ev.courseId}-${dateStr}@moodle-opensource.local`, `DTSTAMP:${dateStr}`, `DTSTART:${dateStr}`, `SUMMARY:${ev.title}`, `DESCRIPTION:${ev.type}`, 'END:VEVENT'); }
    lines.push('END:VCALENDAR');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="moodle-opensource.ics"'); res.send(lines.join('\r\n'));
  }
}
