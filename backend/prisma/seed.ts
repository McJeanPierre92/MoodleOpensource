/* eslint-disable no-console */
import { PrismaClient, OrgRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SYSTEM_PERMISSIONS: { codename: string; description: string }[] = [
  // === Gestión de usuarios ===
  { codename: 'user.create', description: 'Crear usuarios' },
  { codename: 'user.read', description: 'Ver usuarios' },
  { codename: 'user.update', description: 'Editar usuarios' },
  { codename: 'user.delete', description: 'Eliminar usuarios' },
  { codename: 'user.manage_roles', description: 'Asignar roles' },

  // === Gestión de cursos ===
  { codename: 'course.create', description: 'Crear cursos' },
  { codename: 'course.read', description: 'Ver cursos' },
  { codename: 'course.update', description: 'Editar configuración de curso' },
  { codename: 'course.delete', description: 'Eliminar cursos' },
  { codename: 'course.manage_content', description: 'Gestionar contenido' },

  // === Matriculación ===
  { codename: 'enrollment.manage', description: 'Matricular/desmatricular usuarios' },
  { codename: 'enrollment.view', description: 'Ver lista de participantes' },

  // === Actividades ===
  { codename: 'activity.create', description: 'Crear actividades' },
  { codename: 'activity.edit', description: 'Editar actividades' },
  { codename: 'activity.delete', description: 'Eliminar actividades' },

  // === Calificaciones ===
  { codename: 'grade.view_own', description: 'Ver calificaciones propias' },
  { codename: 'grade.view_all', description: 'Ver todas las calificaciones del curso' },
  { codename: 'grade.edit', description: 'Editar/sobrescribir calificaciones' },
  { codename: 'grade.export', description: 'Exportar actas de calificación' },

  // === Tareas ===
  { codename: 'assignment.submit', description: 'Entregar tareas' },
  { codename: 'assignment.grade', description: 'Calificar entregas' },

  // === Quizzes ===
  { codename: 'quiz.attempt', description: 'Realizar intentos de quiz' },
  { codename: 'quiz.manage_questions', description: 'Gestionar banco de preguntas' },
  { codename: 'quiz.grade_essay', description: 'Calificar preguntas de ensayo' },

  // === Foros ===
  { codename: 'forum.post', description: 'Publicar en foros' },
  { codename: 'forum.moderate', description: 'Moderar foros' },

  // === Administración ===
  { codename: 'org.manage', description: 'Gestionar configuración de la organización' },
  { codename: 'org.view_audit', description: 'Ver registros de auditoría' },
  { codename: 'org.view_reports', description: 'Ver reportes institucionales' },

  // === SCORM / LTI ===
  { codename: 'scorm.upload', description: 'Subir paquetes SCORM' },
  { codename: 'lti.configure', description: 'Configurar herramientas LTI' },
];

const ROLE_PERMISSION_MAP: Record<string, string[]> = {
  SUPER_ADMIN: SYSTEM_PERMISSIONS.map((p) => p.codename),
  ADMIN: SYSTEM_PERMISSIONS.map((p) => p.codename),
  MANAGER: [
    'course.create', 'course.read', 'course.update',
    'course.manage_content', 'enrollment.manage', 'enrollment.view',
    'activity.create', 'activity.edit', 'activity.delete',
    'grade.view_all', 'grade.edit', 'grade.export',
    'assignment.grade', 'quiz.manage_questions', 'quiz.grade_essay',
    'forum.moderate', 'org.view_reports', 'scorm.upload',
  ],
  TEACHER: [
    'course.read', 'course.manage_content',
    'enrollment.view',
    'activity.create', 'activity.edit', 'activity.delete',
    'grade.view_all', 'grade.edit', 'grade.export',
    'assignment.grade', 'quiz.manage_questions', 'quiz.grade_essay',
    'forum.moderate', 'forum.post',
  ],
  TEACHER_ASSISTANT: [
    'course.read',
    'enrollment.view',
    'grade.view_all', 'grade.edit',
    'assignment.grade', 'quiz.grade_essay',
    'forum.post',
  ],
  STUDENT: [
    'course.read',
    'grade.view_own',
    'assignment.submit',
    'quiz.attempt',
    'forum.post',
  ],
};

const DEMO_USERS = [
  {
    email: 'admin@moodle-opensource.local',
    firstName: 'Carlos',
    lastName: 'Administrador',
    password: 'Admin123!',
    orgRole: 'ADMIN' as const,
  },
  {
    email: 'maria.lopez@moodle-opensource.local',
    firstName: 'María',
    lastName: 'López',
    password: 'Teacher123!',
    orgRole: 'TEACHER' as const,
  },
  {
    email: 'juan.perez@moodle-opensource.local',
    firstName: 'Juan',
    lastName: 'Pérez',
    password: 'Student123!',
    orgRole: 'STUDENT' as const,
  },
];

async function main() {
  console.log('🌱 Iniciando seed de datos LMS...\n');

  // 1. Crear organización por defecto
  const org = await prisma.organization.upsert({
    where: { slug: 'default' },
    update: {},
    create: {
      name: 'Moodle OpenSource Demo',
      slug: 'default',
      settings: {},
      isActive: true,
    },
  });
  console.log('  ✅ Organización creada:', org.name, `(id=${org.id})`);

  // 2. Crear permisos
  console.log('  🔐 Creando permisos...');
  for (const perm of SYSTEM_PERMISSIONS) {
    await prisma.permission.upsert({
      where: {
        organizationId_codename: {
          organizationId: org.id,
          codename: perm.codename,
        },
      },
      update: { description: perm.description },
      create: {
        organizationId: org.id,
        codename: perm.codename,
        description: perm.description,
      },
    });
  }
  console.log(`  ✅ ${SYSTEM_PERMISSIONS.length} permisos creados`);

  // 3. Crear roles y asignar permisos
  console.log('  👥 Creando roles...');
  const roleIds: Record<string, string> = {};

  for (const [roleName, permissionCodenames] of Object.entries(ROLE_PERMISSION_MAP)) {
    const role = await prisma.role.upsert({
      where: {
        organizationId_name: {
          organizationId: org.id,
          name: roleName,
        },
      },
      update: { isSystem: true },
      create: {
        organizationId: org.id,
        name: roleName,
        isSystem: true,
      },
    });
    roleIds[roleName] = role.id;

    // Limpiar permisos previos y re-asignar
    await prisma.rolePermission.deleteMany({
      where: { roleId: role.id },
    });

    const permissions = await prisma.permission.findMany({
      where: {
        organizationId: org.id,
        codename: { in: permissionCodenames },
      },
    });

    for (const perm of permissions) {
      await prisma.rolePermission.create({
        data: { roleId: role.id, permissionId: perm.id },
      });
    }
  }
  console.log('  ✅ Roles creados:', Object.keys(roleIds).join(', '));

  // 4. Crear usuarios demo
  console.log('  👤 Creando usuarios demo...');
  const roleMap: Record<string, string> = {
    ADMIN: roleIds['ADMIN'],
    TEACHER: roleIds['TEACHER'],
    TEACHER_ASSISTANT: roleIds['TEACHER_ASSISTANT'],
    STUDENT: roleIds['STUDENT'],
  };

  for (const userData of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {},
      create: {
        email: userData.email,
        passwordHash: await bcrypt.hash(userData.password, 10),
        firstName: userData.firstName,
        lastName: userData.lastName,
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.organizationMembership.upsert({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: org.id,
        },
      },
      update: { role: userData.orgRole as OrgRole, isActive: true },
      create: {
        userId: user.id,
        organizationId: org.id,
        role: userData.orgRole as OrgRole,
        isActive: true,
      },
    });

    const roleId = roleMap[userData.orgRole];
    if (roleId) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }
  }
  console.log(`  ✅ ${DEMO_USERS.length} usuarios demo creados`);

  console.log('\n🎉 Seed completado.');
  console.log('   Credenciales demo:');
  console.log('   Admin:   admin@moodle-opensource.local / Admin123!');
  console.log('   Teacher: maria.lopez@moodle-opensource.local / Teacher123!');
  console.log('   Student: juan.perez@moodle-opensource.local / Student123!');
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
