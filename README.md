# Moodle OpenSource

LMS multi-tenant open source construido con **NestJS** (backend) + **Next.js** (frontend) + **Prisma** (ORM) + **PostgreSQL** + **MinIO** (almacenamiento).

Inspirado en Moodle, con foco en el contexto académico ecuatoriano (ULEAM, CES).

## Estructura

```
MoodleOpenSource/
├── backend/         NestJS + Prisma
├── frontend/        Next.js + Tailwind + shadcn/ui
├── docker/          init-db.sql, docker-compose.yml
├── PROGRESO.md      Estado de fases
├── PENDIENTES.md    Issues pendientes
└── README.md
```

## Setup local (este equipo)

1. PostgreSQL 18 instalado nativamente. Crear DB:
   ```sql
   CREATE DATABASE lms_dev;
   CREATE USER lms WITH PASSWORD 'lms_secret' SUPERUSER;
   ```
2. Backend: `cd backend && npm install && npx prisma migrate dev && npm run start:dev`
3. Frontend: `cd frontend && npm install && npm run dev`

## Setup con Docker (otros entornos)

1. `docker compose up -d`
2. `cd backend && npx prisma migrate dev && npm run start:dev`
3. `cd frontend && npm install && npm run dev`

## Credenciales seed

- Admin: `admin@uleam.edu.ec / Admin123!`
- Teacher: `maria.lopez@uleam.edu.ec / Teacher123!`
- Student: `juan.perez@uleam.edu.ec / Student123!`
