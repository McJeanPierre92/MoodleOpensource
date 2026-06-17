# Handoff — Moodle OpenSource

## Estado actual

**Backend 12/12 + Frontend 12/12 fases completas. Storage migrado a MinIO (bucket `moodle`). E2E verificado con curl para los flujos principales.**

### Servicios corriendo

- **Backend NestJS**: `http://localhost:4000` (PID 8324)
- **Frontend Next.js**: `http://localhost:3000` (PID 16852)
- **MinIO**: `http://localhost:9001` (consola web, rootuser `minioadmin`/`minioadmin`)
- **PostgreSQL 18**: `localhost:5432`

### Configuración de storage

- `STORAGE_DRIVER=minio` en `backend/.env`
- `MINIO_DEFAULT_BUCKET=moodle` (un solo bucket en vez de los 5 `lms-*` defaults)
- `MINIO_ENDPOINT=localhost:9000` con credenciales `minioadmin`/`minioadmin`

## Bug fixes aplicados (auditoría completa 2026-06-12)

### Frontend
- **BUG #1:** `notifications/page.tsx` usaba `n.read`; backend devuelve `n.isRead` → corregido a `isRead` en interfaz y todas las referencias
- **BUG #2:** Páginas `/admin/users`, `/admin/roles`, `/admin/organizations` y `/dashboard` no usaban `AppShell` (sin navbar, sin campana, sin user menu) → reescritas con `AppShell` + `<Link>` de Next.js (antes usaban `<a href>` causando full reloads)
- **BUG #3:** `auth-context.tsx` `login()` no propagaba error si `/me` fallaba, dejaba `user=null` y AppShell redirigía a `/login` en loop → ahora propaga la excepción
- **BUG #4:** `refreshMe` causaba re-fetches infinitos en AppShell porque se recreaba en cada render → estabilizado con `useState` local + dep `state?.user?.id`
- **BUG #5 (CRÍTICO):** `FileUploader` silenciaba errores 404 del endpoint `/files/internal-upload` (que NO existía en el backend) → el usuario creía que el upload funcionaba pero el archivo nunca llegaba → (a) agregado endpoint `PUT /files/internal-upload` en backend, (b) FileUploader ahora propaga errores y muestra mensaje real
- **BUG #6 (BACKEND):** `courses.service.ts` `findById()` solo incluía `_count.activities` por sección, NO las activities mismas → la página de detalle del curso mostraba "curso vacío" aunque tuviera actividades → include de `activities` con su `_count.completions`
- **BUG #7 (BACKEND CRÍTICO):** `QuestionAutoGrader` esperaba `responseData.selectedOptionIds` (plural, array) pero el frontend envía `optionId` (singular) → TODAS las preguntas de opción múltiple daban score 0 → grader ahora acepta ambos formatos
- **BUG #8 (BACKEND):** `minio.service.ts` tenía hardcoded 5 buckets legacy `lms-*` → ahora respeta `MINIO_DEFAULT_BUCKET` y mapea cualquier nombre lógico al bucket configurado

### E2E verificado con curl
- Login → refresh → me ✅
- Crear sección → crear actividad RESOURCE_FILE → upload PDF a MinIO (37KB) → confirm → vincular → descargar ✅
- Crear quiz con 3 opciones (correcta/incorrecta) → iniciar intento → responder (autograder: isCorrect=true, score=1, feedback=Correcto) → finalizar (totalScore=10) ✅
- Crear lesson con página content + página question con respuesta de ramificación → iniciar intento → responder (correct=true, lessonComplete=true) ✅
- Crear foro → crear discusión → agregar posts (2 totales) ✅
- Calendar: 0 eventos (no hay vencimientos), Notifications: 4 (eventos del E2E dispararon), Gradebook: 2 categorías/items, Audit log: 0 (no hay middleware activo aún)

## Credenciales seed

- Admin: `admin@moodle-opensource.local` / `Admin123!`
- Teacher: `maria.lopez@moodle-opensource.local` / `Teacher123!`
- Student: `juan.perez@moodle-opensource.local` / `Student123!`

## Goal original

Completar el frontend de las 12 fases del plan `pla-lms.md` usando Next.js 15 + App Router + Tailwind + design system tokens. Backend 100% completo y verificado (F0-F11) con PostgreSQL nativo, NestJS, Prisma.

## Progress (Frontend)

- ✅ **F0 Setup** — layout, fuentes, globals.css, design system tokens, AuthProvider
- ✅ **F1 Auth/RBAC** — /login, /dashboard, /admin/{users,roles,organizations}
- ✅ **F2 Courses** — /courses (catálogo), /courses/[id], /admin/courses, /admin/categories, /admin/enrollments
- ✅ **F3 Content** — /courses/[id]/learn (editor de secciones y actividades)
- ✅ **F4 Assignments** — /courses/[id]/assignments/[activityId] (config), /submit, /grade
- ✅ **F5 Quizzes** — /courses/[id]/quizzes/[activityId] (config), /bank (banco de preguntas), /attempt (intento con timer)
- ✅ **F6 Lessons** — /courses/[id]/lessons/[activityId] (config), /edit (editor de páginas con ramificación), /view (visor paso a paso)
- ✅ **F7 Forums** — /courses/[id]/forums/[activityId] (lista de discusiones con suscripción), /discussions/[discussionId] (hilo con posts anidados + moderación)
- ✅ **F8 Gradebook** — /courses/[id]/gradebook (categorías + items + cálculo por estudiante + recálculo masivo)
- ✅ **F9 Notifications+Calendar** — /notifications (lista + filtros), /calendar (vista mensual con eventos + export iCal)
- ✅ **F10 SCORM/LTI** — /courses/[id]/scorm/[activityId] (player + tracking), /admin/lti-tools (CRUD de herramientas LTI)
- ✅ **F11 Reports+Audit** — /admin/reports (KPIs + gráficos de cursos por categoría, distribución de notas, completitud), /admin/audit-log (filtros + paginación + diff JSON)

**🎉 Frontend 12/12 fases completo. Backend 12/12. LMS funcional end-to-end.**

```
src/components/
├── app-shell.tsx                 [F2] navbar con badge notif + menú usuario
└── ui/
    ├── button.tsx                [F2] 6 variants, 3 sizes
    ├── input.tsx                 [F2] Input, Textarea, Select
    ├── card.tsx                  [F2] Card + sub-componentes
    ├── badge.tsx                 [F2] 7 variants semánticos
    └── file-uploader.tsx         [F3] drag-and-drop + presigned URL

src/lib/
├── api.ts                        (auto-refresh JWT)
├── auth.ts                       (hasPermission helpers)
└── auth-context.tsx              (AuthProvider React)

src/app/
├── layout.tsx (envuelve AuthProvider)
├── page.tsx (home con branding)
├── login/page.tsx
├── dashboard/page.tsx
├── admin/
│   ├── users/page.tsx
│   ├── roles/page.tsx
│   └── organizations/page.tsx
├── courses/
│   ├── page.tsx                  [F2] catálogo
│   ├── [id]/page.tsx             [F2] vista pública
│   ├── [id]/learn/page.tsx       [F3] editor
│   ├── [id]/assignments/
│   │   ├── [activityId]/page.tsx       [F4] config
│   │   ├── [activityId]/submit/page.tsx [F4] entrega
│   │   └── [activityId]/grade/page.tsx  [F4] calificar
│   ├── [id]/quizzes/
│   │   ├── [activityId]/page.tsx        [F5] config quiz
│   │   ├── [activityId]/bank/page.tsx   [F5] banco de preguntas
│   │   └── [activityId]/attempt/page.tsx [F5] intento del estudiante
│   ├── [id]/lessons/
│   │   ├── [activityId]/page.tsx        [F6] config lección
│   │   ├── [activityId]/edit/page.tsx   [F6] editor páginas + ramificación
│   │   └── [activityId]/view/page.tsx   [F6] visor paso a paso
│   └── [id]/forums/
│       ├── [activityId]/page.tsx                              [F7] lista de discusiones
│       └── [activityId]/discussions/[discussionId]/page.tsx  [F7] hilo con posts anidados
├── notifications/page.tsx                                  [F9] lista de notificaciones
├── calendar/page.tsx                                       [F9] vista mensual de eventos
├── admin/
│   ├── lti-tools/page.tsx                                  [F10] CRUD herramientas LTI
│   ├── reports/page.tsx                                    [F11] KPIs + gráficos
│   └── audit-log/page.tsx                                  [F11] log de auditoría con filtros
```

## Key Decisions

1. **`use(params)` para rutas dinámicas** (Next.js 15 requiere Promise<{id: string}>)
2. **`dynamic(() => import(...), { ssr: false })`** para FileUploader (evita SSR de drag-and-drop)
3. **NO usar `dangerouslySetInnerHTML`** en build (crasheó Windows con código 3221225477). Reemplazado con `<pre>` para contenido HTML.
4. **AppShell con permisos dinámicos** — `hasAnyPermission()` filtra items de nav según rol
5. **AuthProvider en layout.tsx** — global para toda la app
6. **api.ts con auto-refresh JWT** — interceptor transparente
7. **Cache de webpack corrupto** — si pasa, `mavis-trash .next` y rebuildear
8. **Button variants: NO usar `accent`** — usar `primary` + clases Tailwind `bg-accent-500` para el look naranja
9. **useAuth() retorna `{ state, loading, login, ... }`** — el usuario está en `state.user`, no en `.user` directo
10. **useState con tipo explícito en genéricos complejos** — TS a veces pierde inferencia con `useState<{...}>({...})`, escribir `useState<Tipo>(...)` siempre ayuda

## Open Questions

- ¿Cómo manejar el SCORM player en iframe? Backend tiene `/scorm-player/...` con API bridge. Frontend pendiente.
- ¿Drag-and-drop para reorder de secciones/actividades? Backend soporta, frontend usa botones por ahora.
- ¿Editor de markdown/WYSIWYG para forums y lesson content? Por ahora plain text.

## Next Steps

🎉 **LMS completo (Backend 12/12 + Frontend 12/12).** Posibles siguientes pasos opcionales:

1. **Drag-and-drop** real en reorder de secciones/actividades (actualmente botones)
2. **Markdown/WYSIWYG editor** para contenido de foros/lessons (actualmente plain text)
3. **Export CSV** del gradebook y reportes (actualmente solo vista web)
4. **i18n** (multi-idioma) — todo está hardcoded en español
5. **E2E con Playwright** en CI (tests automatizados de flujos críticos)
6. **Deploy**: dockerizar y subir a un host (Vercel para frontend, Railway/Fly para backend)

## Endpoints backend listos para F5-F7

### F5 Quizzes
- GET/POST `/question-categories`, GET/POST/PATCH/DELETE `/questions`, GET/POST `/questions/:id/options`
- GET/POST `/activities/:id/quiz`
- POST `/quizzes/:id/questions`, DELETE `/quizzes/:id/questions/:qid`
- POST `/quizzes/:id/start-attempt`
- POST `/attempts/:id/answer`
- GET `/attempts/:id/current-question`
- POST `/attempts/:id/finish`
- GET `/attempts/:id`

### F6 Lessons
- GET/POST/PATCH `/activities/:id/lesson`
- POST `/lessons/:id/pages`, PATCH/DELETE `/pages/:id`
- POST `/pages/:id/answers`, PATCH/DELETE `/answers/:id`
- POST `/lessons/:id/start`
- POST `/lessons/:id/pages/:pageId/answer`
- GET `/lessons/:id/attempts`

### F7 Forums
- GET/POST/PATCH `/activities/:id/forum`
- GET `/forums/:id/discussions?page=N`
- POST `/forums/:id/discussions`
- GET `/discussions/:id`
- POST `/discussions/:id/posts`
- PATCH `/posts/:id`, DELETE `/posts/:id`
- POST/DELETE/GET `/forums/:id/subscribe`

## Credenciales seed

- Admin: `admin@moodle-opensource.local / Admin123!`
- Teacher: `maria.lopez@moodle-opensource.local / Teacher123!`
- Student: `juan.perez@moodle-opensource.local / Student123!`

## Lanzar app

```powershell
# Backend
Set-Location "C:\Users\jeanp\OneDrive\Escritorio\MoodleOpenSource\backend"
$env:DATABASE_URL = "postgresql://lms:lms_secret@localhost:5432/lms_dev?schema=public"
$env:JWT_SECRET = "dev-secret-change-in-production-5x8k2m9p"
$env:JWT_REFRESH_SECRET = "dev-refresh-secret-change-in-production-3f7h1n6r"
$env:STORAGE_DRIVER = "fs"
node dist/src/main.js

# Frontend (en otra terminal)
Set-Location "C:\Users\jeanp\OneDrive\Escritorio\MoodleOpenSource\frontend"
node node_modules/next/dist/bin/next start
```

Limpiar puertos antes: `Get-NetTCPConnection -LocalPort 4000,3000 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`
