// Eventos LMS desacoplados (pub/sub via @nestjs/event-emitter)

export const LMS_EVENTS = {
  // Assignments
  SUBMISSION_CREATED: 'submission.created',
  SUBMISSION_GRADED: 'submission.graded',
  SUBMISSION_RETURNED: 'submission.returned',

  // Quizzes
  QUIZ_ATTEMPT_STARTED: 'quiz.attempt.started',
  QUIZ_ATTEMPT_COMPLETED: 'quiz.attempt.completed',

  // Forums
  FORUM_DISCUSSION_CREATED: 'forum.discussion.created',
  FORUM_POST_CREATED: 'forum.post.created',

  // Enrollments
  ENROLLMENT_CREATED: 'enrollment.created',
  ENROLLMENT_UPDATED: 'enrollment.updated',

  // Courses
  COURSE_STARTED: 'course.started',

  // Grades
  GRADE_UPDATED: 'grade.updated',
  GRADE_OVERRIDDEN: 'grade.overridden',
} as const;

export interface SubmissionGradedPayload {
  submissionId: string;
  assignmentId: string;
  activityId: string;
  userId: string;
  graderId: string;
  grade: number;
  maxGrade: number;
  courseId: string;
}

export interface QuizAttemptCompletedPayload {
  attemptId: string;
  quizId: string;
  activityId: string;
  userId: string;
  score: number;
  needsManualGrading: boolean;
  courseId: string;
}

export interface ForumPostCreatedPayload {
  postId: string;
  discussionId: string;
  forumId: string;
  activityId: string;
  authorId: string;
  courseId: string;
  isReply: boolean;
}

export interface EnrollmentCreatedPayload {
  enrollmentId: string;
  userId: string;
  courseId: string;
  role: string;
}
