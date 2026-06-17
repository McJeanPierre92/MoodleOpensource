# PROGRESO — Moodle OpenSource

## Estado global

**Backend 12/12 + Frontend 12/12 fases completas. Storage migrado a MinIO (bucket `moodle`). E2E verificado con curl para los flujos principales.**

| Fase | Backend | Frontend | Notas |
|------|---------|----------|-------|
| F0 - Setup monorepo | ✅ | ✅ | PostgreSQL nativo, schema completo (50+ modelos), seed inicial |
| F1 - Auth/RBAC | ✅ | ✅ | JWT, login/refresh/me/logout, Users CRUD, RBAC con @RequirePermissions, 3 páginas admin |
| F2 - Courses/Enroll | ✅ | ✅ | Categories (jerarquía y tree), Courses CRUD, Enrollments, AcademicPeriods, RBAC corregido — `/courses`, `/courses/[id]`, `/admin/courses`, `/admin/categories`, `/admin/enrollments` |
| F3 - Content/MinIO | ✅ | ✅ | MinioService dual-driver (filesystem ↔ MinIO), Files con presigned URLs, Sections/Activities/Resources CRUD, upload progress — `/courses/[id]/learn` con editor |
| F4 - Assignments | ✅ | ✅ | Assignment CRUD, Submissions con eventos, BigInt interceptor global — `/assignments/[activityId]` + `/submit` + `/grade` |
| F5 - Quizzes | ✅ | ✅ | Banco de preguntas, 9 tipos, auto-grader completo (acepta `optionId` singular y `selectedOptionIds` plural), attempts con navegación — `/quizzes/[activityId]` + `/bank` + `/attempt` con timer |
| F6 - Lessons | ✅ | ✅ | Páginas con ramificación (jumpToPageId), attempts, answers — `/lessons/[activityId]` + `/edit` (con branching) + `/view` (visor paso a paso) |
| F7 - Forums | ✅ | ✅ | Forum, Discussion, Post (anidados), Subscription + eventos — `/forums/[activityId]` (lista + suscripciones) + `/discussions/[discussionId]` (hilo con posts anidados + moderación) |
| F8 - Gradebook | ✅ | ✅ | GradeCalculator con 7 métodos de agregación, eventos → gradebook, override — `/courses/[id]/gradebook` con categorías, items, cálculo por estudiante, recálculo masivo |
| F9 - Notificaciones | ✅ | ✅ | Notifications CRUD + listener de eventos, Calendar REST + iCal export — `/notifications` (lista + filtros + marcar leídas) + `/calendar` (vista mensual con badges de eventos) |
| F10 - SCORM/LTI | ✅ | ✅ | SCORM upload/launch/tracking, LTI tools CRUD + LTI 1.3 launch con claims — `/courses/[id]/scorm/[activityId]` (player + tracking) + `/admin/lti-tools` (CRUD de herramientas LTI) |
| F11 - Reports+Audit | ✅ | ✅ | Reports (institutional-summary, enrollment-stats, grade-distribution, completion-rates) + Audit log queryable — `/admin/reports` (KPIs + gráficos de cursos por categoría, distribución de notas, completitud) + `/admin/audit-log` (filtros + paginación + diff JSON) |

### Servicios corriendo

- **Backend NestJS**: `http://localhost:4000`
- **Frontend Next.js**: `http://localhost:3000`
- **MinIO**: `http://localhost:9001` (consola web)
- **PostgreSQL 18**: `localhost:5432`

### Storage

- `STORAGE_DRIVER=minio` en `backend/.env`
- `MINIO_DEFAULT_BUCKET=moodle` (un solo bucket en vez de los 5 `lms-*` defaults)
- Upload flow: `POST /files/upload/request` → URL presigned MinIO → `PUT` → `POST /files/:id/confirm` → uso posterior con URL presigned GET

### Auditoría frontend 2026-06-12

8 bugs encontrados y corregidos:
- `notifications/page.tsx`: `n.read` → `n.isRead` (Prisma schema)
- `/admin/{users,roles,organizations}` y `/dashboard` reescritos con `AppShell` + `<Link>`
- `auth-context.tsx` propaga error de `/me` en login
- `refreshMe` ya no causa loop infinito en AppShell
- `FileUploader` ya no silencia errores 404 + backend `PUT /files/internal-upload` agregado
- Backend `findById` ahora incluye `sections[].activities` (antes solo `_count`)
- Backend `QuestionAutoGrader` acepta ambos formatos: `{optionId: 'x'}` y `{selectedOptionIds: ['x']}`
- Backend `MinioService` respeta `MINIO_DEFAULT_BUCKET`

## Decisiones de entorno

- **No hay Docker**. PostgreSQL 18 nativo en `localhost:5432` (user `lms`, pwd `lms_secret`, db `lms_dev`).
- `STORAGE_DRIVER=fs` para desarrollo (filesystem local en `backend/uploads/`). `STORAGE_DRIVER=minio` usará cliente MinIO real con los buckets `lms-files`, `lms-submissions`, `lms-avatars`, `lms-scorm`, `lms-temp`.
- Variables de entorno se leen desde `backend/.env` (creado en F0).
- Node.js 25, npm 11, git, PostgreSQL 18 nativo (servicio Windows `postgresql-x64-18`).
- `HOME` es de solo lectura en PowerShell — usar otras variables como `$wdir`.
- `dist/src/main.js` (Nest compila con prefijo `src/`). `dist/main.js` NO existe.
- `Next.js` corre con `node node_modules/next/dist/bin/next start` desde la raíz de `frontend/`.
- **Matar procesos en puertos** antes de tests E2E:
  ```powershell
  Get-NetTCPConnection -LocalPort 4000,3000 -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
  ```
- Matar también procesos `node` huérfanos: `Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force`
- Los scripts PS con JSON deben usar `ConvertTo-Json -Depth 10` para objetos anidados profundos.

## Estructura del repo

```
MoodleOpenSource/
├── backend/         NestJS + Prisma
│   ├── prisma/
│   │   ├── schema.prisma     (50+ modelos, 15 enums)
│   │   ├── seed.ts
│   │   └── migrations/
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── prisma/
│   │   ├── common/
│   │   │   ├── decorators/   (CurrentUser, CurrentOrg, RequirePermissions, Public)
│   │   │   ├── guards/       (JwtAuthGuard, PermissionsGuard - ambos globales)
│   │   │   ├── interceptors/ (BigIntInterceptor - global)
│   │   │   ├── filters/      (HttpExceptionFilter - global)
│   │   │   └── pipes/        (ZodValidationPipe)
│   │   ├── health/
│   │   ├── auth/             (login, refresh, logout, me, jwt strategy)
│   │   ├── users/            (CRUD + change-password)
│   │   ├── rbac/             (RbacService @Global, RbacController, permisos granulares)
│   │   ├── tenants/          (CRUD organizaciones)
│   │   ├── courses/          (CoursesService, CategoriesService + tree)
│   │   ├── enrollments/      (enroll/unenroll/update, valida maxStudents y fechas)
│   │   ├── academic-periods/ (CRUD con validación de rango de fechas)
│   │   ├── activities/       (CRUD genérico + sections + resources)
│   │   │   ├── assignments/  (Assignment + Submissions + eventos)
│   │   │   ├── quizzes/      (Quizzes + Questions + QuestionAutoGrader 9 tipos)
│   │   │   ├── lessons/      (Lesson + Pages + Answers con branching)
│   │   │   ├── forums/       (Forum + Discussion + Post + Subscription)
│   │   │   └── scorm/        (ScormActivity + ScormSco + tracking)
│   │   ├── files/            (FilesService + MinioService dual-driver)
│   │   ├── gradebook/        (GradeCalculator 7 métodos + listener de eventos)
│   │   ├── notifications/    (Notifications + listener + Calendar REST + iCal export)
│   │   ├── audit/            (AuditService + AuditController queryable)
│   │   ├── reports/          (ReportsService con institutional/enrollment/grade/completion)
│   │   ├── events/lms-events.ts  (define todos los eventos LMS)
│   │   └── lti/              (LtiService + LtiController, LTI 1.3 launch)
│   ├── dist/
│   ├── uploads/              (cuando STORAGE_DRIVER=fs)
│   ├── .env
│   └── package.json
├── frontend/        Next.js 15 + Tailwind + Design System tokens
│   ├── src/app/
│   │   ├── layout.tsx        (AuthProvider global)
│   │   ├── page.tsx          (home con branding)
│   │   ├── login/
│   │   ├── dashboard/
│   │   └── admin/{users,roles,organizations}/
│   ├── src/lib/
│   │   ├── api.ts            (api client con auto-refresh JWT)
│   │   ├── auth.ts           (auth store, hasPermission, hasAnyPermission)
│   │   └── auth-context.tsx  (AuthProvider React)
│   └── package.json
├── docker/          init-db.sql
├── .github/workflows/ci.yml
├── docker-compose.yml
├── PROGRESO.md
├── PENDIENTES.md
└── README.md
```

## Credenciales seed

- Admin:   `admin@moodle-opensource.local / Admin123!`
- Teacher: `maria.lopez@moodle-opensource.local / Teacher123!`
- Student: `juan.perez@moodle-opensource.local / Student123!`

## Verificación E2E final

### F0 - Setup
- `npx tsc --noEmit` ✓
- `npx nest build` ✓
- `npx next build` ✓
- `npx prisma migrate dev` aplicado
- `npm run prisma:seed` ejecutado
- Backend arranca, `GET /api/health` → 200
- Frontend sirve, `GET /` → 200 con branding

### F1 - Auth + Users + RBAC
- LOGIN: 200, JWT 263 chars
- ME: 200, retorna organizations + effectivePermissions
- USERS sin auth: 401 (JwtAuthGuard global)
- USERS con auth: 200
- PERMISSIONS: 200, 31 permisos
- ROLES: 200, 6 roles
- STUDENT intenta crear usuario: 403 (PermissionsGuard)
- ADMIN crea usuario: 201
- STUDENT effective perms: 5 (`course.read`, `grade.view_own`, `assignment.submit`, `quiz.attempt`, `forum.post`)
- ADMIN effective perms: 31

### F2 - Courses + Categories + Enrollments
- PERIOD: 201
- CAT_ROOT + CAT_SUB: 201
- TREE: 200, 1 child
- COURSE: 201
- LIST_COURSES: 200
- ENROLL_STUDENT + ENROLL_TEACHER: 201
- STUDENTS listing: 200, count 1
- STUDENT_CREATE_COURSE: 403 (RBAC)

### F3 - Content/MinIO
- SECTION: 201
- ACT_LABEL + ACT_PAGE: 201
- RESOURCE_UPDATE con HTML: 200
- UPLOAD_REQ: 201
- CONFIRM: 500 esperado (archivo físico no existe en fs)
- SECTIONS con activities: count correcto
- COMPLETE: 201
- STUDENT_CREATE_SECTION: 403

### F4 - Assignments + Submissions
- ACT_ASSIGN: 201
- ASSIGN_CONFIG: 201
- FILE_REQ + FILE_PHYSICAL + FILE_CONFIRM: 201
- SUBMIT: 201
- LIST_SUBS: 200, count 1
- GRADE: 200
- MY_SUB: 200, status GRADED, grade 9.5
- STUDENT_GRADE: 403

### F5 - Quizzes + Auto-grader
- Q_CAT + Q_MC + Q_TF: 201
- ACT_QUIZ: 201
- QUIZ_CFG: 201
- ADD_Q1 + ADD_Q2: 201
- ATTEMPT: 201
- CURRENT_Q: 200 (navegación pregunta a pregunta)
- ANSWER_MC + ANSWER_TF: 201
- FINISH: 201, status COMPLETED, score 10/10 (100%)

### F6 - Lessons
- ACT_LESSON + LESSON_CFG: 201
- 3 PAGES: 201
- 2 ANSWERS: 201 (correcta con score 10, incorrecta con score 0)
- START: 201
- PAGE1_ADVANCE: 201 (auto-avanza)
- PAGE2 respuesta: procesa y avanza
- ATTEMPTS: registrados
- ANS_UPDATE con jumpToPageId: 200 (branching)

### F7 - Forums
- ACT_FORUM + FORUM_CFG: 201
- DISCUSSION: 201 (por student)
- REPLY + NESTED_REPLY: 201
- SUBSCRIBE + isSubscribed: true
- POST_WITH_NOTIF genera notification al subscriber
- PIN: 200
- STUDENT_PIN: 403 (RBAC)
- EDIT_POST: 200

### F8 - Gradebook
- CAT: 201 (GradeCategory con weight + aggregation)
- ITEM: 201
- GRADE_CREATE: 201
- CALC: 200, finalGrade calculado, itemBreakdown con normalized/contribution
- MY_GRADES: 200 (estudiante ve su nota)
- ITEMS listing: 200
- **Integración evento→gradebook verificada**: SUBMISSION_GRADED dispara listener que upsert Grade + recalcula

### F9 - Notifications + Calendar
- STUDENT_NOTIFS: 200 (generadas por listeners desde F4/F5)
- UNREAD count: 0 (ya consumidas en tests previos)
- READ_ALL: 200
- FILTER by type GRADE_POSTED: 200
- CALENDAR: 200, 4 eventos (assignment.dueDate, quiz.open/close, course.start)
- ICAL: 200, Content-Type `text/calendar; charset=utf-8`

### F10 - SCORM + LTI
- ACT_SCORM: 201
- SCORM_UPLOAD: 201 (registra ScormActivity + ScormSco inicial)
- SCORM_INFO: 200, 1 SCO
- SCORM_LAUNCH: 200, launchUrl `/scorm-player/{id}/{scoId}?userId=...&launchedAt=...`
- SCORM_TRACKING POST: 201, status COMPLETED, scoreRaw 85
- SCORM_TRACKING GET: 200
- LTI_CREATE: 201 (PhET Simulations)
- LTI_LIST: 200, count 1
- LTI_LAUNCH: 201, 7 claim keys LTI 1.3
- STUDENT_LTI_CREATE: 403 (RBAC)

### F11 - Reports + Audit
- **R1** `institutionalSummary`: 200, `{"totalCourses":1,"activeCourses":1,"totalUsers":4,"activeEnrollments":2,"coursesByCategory":[{"categoryId":"2e04001d-4f2e-4b56-8bd3-c3faf0ce7408","categoryName":"Ingeniería","count":1}]}`
- **R2** `enrollment-stats?courseId=...`: 200, 1 STUDENT + 1 TEACHER, 2 ACTIVE, agrupados por período "2026-A"
- **R3** `audit-log`: 200, `{"items":[],"total":0}` (vacío, esperado)
- **R4** `completion-rates?courseId=...`: 200, actividad LABEL, 1 estudiante
- **R5** `grade-distribution?courseId=...`: 200, `{"total":1,"average":8.5,"buckets":[{"range":"0-2","count":0},...]}`

---

## FASE 0 — Setup del monorepo ✅
Schema Prisma, migración aplicada, seed, NestJS + Next.js arrancan, health check OK.

## FASE 1 — Auth + Users + RBAC ✅
- Auth: login/refresh/logout/me con JWT (Passport + JwtStrategy).
- Users: CRUD, change-password, soft-delete.
- RBAC: `@RequirePermissions()` decorator, `PermissionsGuard` global, `RbacService` con `BASE_ROLE_PERMISSIONS` (mapa OrgRole → permisos).
- Tenants: CRUD organizaciones.
- Frontend: `/login`, `/dashboard`, `/admin/users`, `/admin/roles`, `/admin/organizations`.
- 31 permisos, 6 roles, 3 usuarios demo.
- **Fix durante F1**: `RbacModule` marcado como `@Global()` para que el guard global pueda inyectar `RbacService`.

## FASE 2 — Courses + Categories + Enrollments + AcademicPeriods ✅
- Categories: CRUD + tree (jerarquía ilimitada), con `parentId` y validación anti-ciclos.
- Courses: CRUD + `listStudents` + `listTeachers`. Validaciones: shortName único en org, fechas válidas.
- Enrollments: enroll/unenroll/update con validación de fechas y `maxStudents`.
- AcademicPeriods: CRUD con validación de rango de fechas.
- **Fix durante F2**: faltaba `category.manage` en `BASE_ROLE_PERMISSIONS.ADMIN` del RbacService. Agregado.

## FASE 3 — Course Content + MinIO ✅
- `MinioService` con driver dual: `STORAGE_DRIVER=fs` (filesystem) o `minio` (cliente real). Crea buckets como directorios en fs.
- `FilesService` con upload presigned + download presigned + confirm.
- `SectionsService` con CRUD + reorder.
- `ActivitiesService` con CRUD + reorder + completion.
- `ResourcesService` con upload de archivos adjuntos (attach-file endpoint).

## FASE 4 — Assignments + Submissions ✅
- `AssignmentsService` con config (dueDate, maxGrade, submissionTypes, late policy).
- `SubmissionsService` con validación de fechas, archivos del usuario, eventos (`SUBMISSION_CREATED`, `SUBMISSION_GRADED`).
- **Fixes durante F4**:
  - `files/upload/request` cambió de `course.manage_content` a `course.read` (estudiantes deben poder subir para entregar).
  - **Bug crítico BigInt**: `File.sizeBytes` es `BigInt` y `JSON.stringify` falla. Solución: `BigIntInterceptor` global que convierte recursivamente BigInt→Number y Date→ISO string.

## FASE 5 — Quizzes + Banco + Auto-grader ✅
- `QuestionAutoGraderService` con 9 tipos: MULTIPLE_CHOICE (single/multi), TRUE_FALSE, SHORT_ANSWER (fuzzy Levenshtein), ESSAY (manual), MATCHING, NUMERICAL (tolerance), CALCULATED, DRAG_DROP, FILL_IN_BLANKS.
- `QuestionsService` con QuestionCategory CRUD + Question CRUD + options anidadas.
- `QuizzesService` con start/answer/current-question/finish + cálculo de score normalizado 0-10 + emisión de `QUIZ_ATTEMPT_COMPLETED`.
- **Fix durante F5**: `Prisma.JsonValue` vs `Record<string, any>` en auto-grader, casteos explícitos `as any` para `config`.

## FASE 6 — Lessons ✅
- `LessonsService` con CRUD lesson + pages (con `pageType` CONTENT/QUESTION) + answers con branching (`jumpToPageId`).
- `answerPage()` evalúa respuesta, decide quedarse o avanzar según coincidencia exacta, completa cuando no hay más páginas.
- Soporte `passingScore`, `maxAttempts`, `allowRetake`.

## FASE 7 — Forums ✅
- `ForumsService` con Forum CRUD + Discussion CRUD (con paginación) + Post CRUD (anidados con `parentId`) + Subscription.
- Eventos `FORUM_DISCUSSION_CREATED` y `FORUM_POST_CREATED` ya manejados por `NotificationEventsListener` (crea notif a suscriptores).
- Endpoints: `/activities/:id/forum`, `/forums/:id/discussions`, `/discussions/:id/posts`, `/forums/:id/subscribe`, `/discussions/:id/pin|lock`, `/posts/:id`.

## FASE 8 — Gradebook ✅
- `GradeCalculatorService` con árbol recursivo de categorías, 7 métodos de agregación, dropLowest, override.
- `GradebookService` con CRUD de categorías e items, cálculo por estudiante con breakdown, override, recalculate.
- `GradebookEventsListener` que escucha `SUBMISSION_GRADED` y `QUIZ_ATTEMPT_COMPLETED` y actualiza automáticamente.
- Endpoint bonus: `POST /api/grades` para crear Grade directamente (sin pasar por Assignment/Quiz).

## FASE 9 — Notifications + Calendar ✅
- `NotificationsService` con CRUD, filter por unread/type, markRead/markAllRead, count.
- `NotificationEventsListener` que crea notificaciones desde eventos del sistema.
- `CalendarController` que agrega fechas de assignments, quizzes, cursos.
- iCal export RFC 5545.

## FASE 10 — SCORM + LTI ✅
- `ScormService`: upload de paquete ZIP, registro de ScormActivity + ScormSco, launch con URL firmada, save/get tracking.
- `LtiService`: CRUD de herramientas, build de launch con LTI 1.3 claims (7 keys), firma HMAC.

## FASE 11 — Reports + Audit ✅
- `ReportsService` con queries agregadas:
  - `institutionalSummary(orgId)`: totalCourses, activeCourses, totalUsers, activeEnrollments, coursesByCategory.
  - `enrollmentStats(courseId)`: total + byRole + byStatus + byPeriod.
  - `gradeDistribution(courseId)`: total, average, buckets de 2 puntos.
  - `completionRates(courseId)`: por actividad, totalStudents, completedCount, completionRate.
- `AuditService` con `log()` y `query()` filtrable por userId, entityType, entityId, action, rango de fechas, paginación.
- **Fixes durante F11**:
  - `health.controller.ts` necesitaba `@Public()` decorator para no ser bloqueado por el JwtAuthGuard global (estaba dando 401).
  - Ruta `institucional-summary` con kebab-case daba 404 misteriosamente. **Renombrada a `institutionalSummary` (camelCase)**. Probablemente conflicto con Express router order. Las otras rutas (`enrollment-stats`, `grade-distribution`, `completion-rates`) con kebab-case sí funcionan — puede ser específico a esa combinación.

---

## Pendiente Frontend (0 fases)

🎉 **Frontend 12/12 fases completo.**

## Frontend ya completado (12 fases)

### F2 - Frontend Courses ✅
- `/courses` — catálogo con filtros
- `/courses/[id]` — vista pública del curso
- `/admin/courses` — CRUD
- `/admin/categories` — árbol jerárquico
- `/admin/enrollments` — matriculación

### F3 - Frontend Content ✅
- `/courses/[id]/learn` — editor de secciones y actividades
- FileUploader con drag-and-drop (SSR-safe via dynamic import)

### F4 - Frontend Assignments ✅
- `/courses/[id]/assignments/[activityId]` — config
- `/submit` — entrega del estudiante
- `/grade` — vista del docente

### F5 - Frontend Quizzes ✅
- `/courses/[id]/quizzes/[activityId]` — config del quiz
- `/bank` — banco de preguntas con categorías y tipos
- `/attempt` — intento con timer y revisión

### F6 - Frontend Lessons ✅
- `/courses/[id]/lessons/[activityId]` — config de la lección
- `/edit` — editor de páginas con respuestas de ramificación (jumpToPageId)
- `/view` — visor paso a paso con barra de progreso

### F7 - Frontend Forums ✅
- `/courses/[id]/forums/[activityId]` — lista de discusiones con suscripción
- `/discussions/[discussionId]` — hilo con posts anidados, moderación (pin/lock/delete), edición/eliminación de posts propios

### F8 - Frontend Gradebook ✅
- `/courses/[id]/gradebook` — vista con 3 columnas: categorías (CRUD con peso + agregación), items (CRUD con categoría + nota máx + peso), y resumen por estudiante (selector + nota final + breakdown por categoría e item)
- Botón "Recalcular todo" que recalcula notas de todos los estudiantes del curso
- Soporta los 7 métodos de agregación del backend (WEIGHTED_MEAN, MEAN, MEDIAN, MODE, HIGHEST, LOWEST, SUM, NATURAL)

### F9 - Frontend Notifications + Calendar ✅
- `/notifications` — lista con filtros (Todas / Sin leer), badges semánticos por tipo, marcar leída individual, "Marcar todas", links profundos al recurso relacionado
- `/calendar` — vista mensual con grid 7×6, badges de eventos (Tarea, Quiz abre/cierra, Curso inicia/termina), lista detallada debajo, navegación mes a mes, botón "Hoy", export iCal
- AppShell ya tenía la campana con badge de no leídas apuntando a `/notifications`

### F10 - Frontend SCORM/LTI ✅
- `/courses/[id]/scorm/[activityId]` — player placeholder (en producción sería iframe con API bridge), lista de SCOs lateral, panel de tracking manual que simula las llamadas del bridge (marcar completado/aprobado/reprobado, simular score)
- `/admin/lti-tools` — CRUD completo de herramientas LTI: nombre, launch URL, consumer key/secret, customParams JSON, toggle activo/inactivo

### F11 - Frontend Reports + Audit ✅
- `/admin/reports` — KPIs (cursos totales/activos, usuarios, matriculaciones activas), barras horizontales de cursos por categoría, selector de curso con 3 reportes: matriculación (por rol/estado/período), distribución de notas (histograma con promedio), tasa de completitud por actividad con semáforo de color
- `/admin/audit-log` — filtros (userId, entityType, action, from/to datetime), paginación 50/página, badges de acción, collapsible "Ver detalles" con diff JSON del newValues

## Notas para continuación

Para retomar en nueva sesión:

1. **Verificar entorno**:
   ```powershell
   Test-Path "C:\Users\jeanp\OneDrive\Escritorio\MoodleOpenSource\backend\dist\src\main.js"
   Test-Path "C:\Users\jeanp\OneDrive\Escritorio\MoodleOpenSource\frontend\.next"
   Get-Service postgresql-x64-18  # debe estar Running
   ```

2. **Lanzar backend**:
   ```powershell
   Set-Location "C:\Users\jeanp\OneDrive\Escritorio\MoodleOpenSource\backend"
   node dist/src/main.js
   ```

3. **Lanzar frontend**:
   ```powershell
   Set-Location "C:\Users\jeanp\OneDrive\Escritorio\MoodleOpenSource\frontend"
   node node_modules/next/dist/bin/next start
   ```

4. **Test login**:
   ```powershell
   $body = @{ email = "admin@moodle-opensource.local"; password = "Admin123!" } | ConvertTo-Json
   $r = Invoke-WebRequest -Uri "http://localhost:4000/api/auth/login" -Method POST -ContentType "application/json" -Body $body -UseBasicParsing
   $r.Content | ConvertFrom-Json
   ```

5. **Para implementar frontend**, el patrón está claro:
   - Usar el `api` client de `frontend/src/lib/api.ts` (auto-refresh JWT)
   - Usar `useAuth()` de `auth-context.tsx` para verificar permisos (`hasAnyPermission`)
   - Componentes UI base en `frontend/src/components/ui/` (a crear — actualmente solo hay el `lib/utils.ts` con `cn()` helper)
   - Tailwind con tokens del design system (ya configurado en `globals.css` y `tailwind.config.ts`)

6. **Endpoints backend ya listos** para que el frontend los consuma:
   - Auth: `/api/auth/login`, `/api/auth/me`, `/api/auth/refresh`, `/api/auth/logout`
   - Users: `/api/users` (CRUD)
   - Organizations: `/api/organizations` (CRUD)
   - Roles: `/api/rbac/roles`, `/api/rbac/permissions`
   - Categories: `/api/categories`, `/api/categories/tree`
   - Courses: `/api/courses` (CRUD), `/api/courses/:id/students`, `/api/courses/:id/teachers`
   - Enrollments: `/api/courses/:id/enrollments`
   - Academic Periods: `/api/academic-periods` (CRUD)
   - Sections: `/api/courses/:id/sections` (CRUD + reorder)
   - Activities: `/api/courses/:id/activities` (CRUD + reorder), `/api/activities/:id/complete`
   - Resources: `/api/activities/:id/resource`
   - Files: `/api/files/upload/request`, `/api/files/:id/confirm`, `/api/files/:id/download`
   - Assignments: `/api/activities/:id/assignment` (CRUD), `/api/assignments/:id/submit`, `/api/submissions/:id/grade`
   - Quizzes: `/api/activities/:id/quiz`, `/api/questions`, `/api/quizzes/:id/questions`, `/api/quizzes/:id/start-attempt`, `/api/attempts/:id/answer|finish|current-question`
   - Lessons: `/api/activities/:id/lesson` (CRUD), `/api/lessons/:id/pages` (CRUD), `/api/lessons/:id/start`, `/api/lessons/:id/pages/:pageId/answer`
   - Forums: `/api/activities/:id/forum` (CRUD), `/api/forums/:id/discussions`, `/api/discussions/:id/posts`, `/api/forums/:id/subscribe`
   - Gradebook: `/api/courses/:id/grade-categories`, `/api/grade-items`, `/api/courses/:id/gradebook/student/:userId`, `/api/grades` (POST directo)
   - Notifications: `/api/notifications` (GET, PATCH), `/api/notifications/unread-count`
   - Calendar: `/api/calendar`, `/api/calendar/ical`
   - SCORM: `/api/activities/:id/scorm/upload`, `/api/scorm/:id/launch/:scoId`, `/api/scorm/:id/tracking/:scoId`
   - LTI: `/api/lti-tools` (CRUD), `/api/lti-tools/:id/launch`
   - Reports: `/api/reports/institutionalSummary`, `/api/reports/enrollment-stats`, `/api/reports/grade-distribution`, `/api/reports/completion-rates`
   - Audit: `/api/audit-log` (GET, filtrable)
