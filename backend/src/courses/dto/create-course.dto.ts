import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CourseFormat } from '@prisma/client';

export class CreateCourseDto {
  @ApiProperty({ example: 'Matemáticas Avanzadas 2026', description: 'Nombre completo del curso' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  fullName!: string;

  @ApiProperty({ example: 'MAT2026', description: 'Nombre corto del curso' })
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'shortName solo permite letras, números, guiones y guion bajo' })
  shortName!: string;

  @ApiPropertyOptional({ example: 'Curso introductorio de matemáticas', description: 'Resumen del curso' })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiProperty({ example: 'uuid-categoria', description: 'UUID de la categoría' })
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional({ example: 'uuid-periodo', description: 'UUID del periodo académico' })
  @IsOptional()
  @IsUUID()
  academicPeriodId?: string;

  @ApiPropertyOptional({ enum: CourseFormat, example: 'WEEKLY', description: 'Formato del curso' })
  @IsOptional()
  @IsEnum(CourseFormat)
  format?: CourseFormat;

  @ApiPropertyOptional({ example: '2026-03-01', description: 'Fecha de inicio' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-07-15', description: 'Fecha de fin' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ example: '2026-02-15', description: 'Inicio de inscripciones' })
  @IsOptional()
  @IsDateString()
  enrollmentStart?: string;

  @ApiPropertyOptional({ example: '2026-03-07', description: 'Fin de inscripciones' })
  @IsOptional()
  @IsDateString()
  enrollmentEnd?: string;

  @ApiPropertyOptional({ example: 100, description: 'Máximo de estudiantes' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  maxStudents?: number;

  @ApiPropertyOptional({ example: true, description: 'Curso visible' })
  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;
}

export class UpdateCourseDto {
  @ApiPropertyOptional({ example: 'Matemáticas Avanzadas 2026', description: 'Nombre completo del curso' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ example: 'Curso actualizado', description: 'Resumen del curso' })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiPropertyOptional({ example: 'uuid-categoria', description: 'UUID de la categoría' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'uuid-periodo', description: 'UUID del periodo académico' })
  @IsOptional()
  @IsUUID()
  academicPeriodId?: string;

  @ApiPropertyOptional({ enum: CourseFormat, description: 'Formato del curso' })
  @IsOptional()
  @IsEnum(CourseFormat)
  format?: CourseFormat;

  @ApiPropertyOptional({ example: '2026-03-01', description: 'Fecha de inicio' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-07-15', description: 'Fecha de fin' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ example: '2026-02-15', description: 'Inicio de inscripciones' })
  @IsOptional()
  @IsDateString()
  enrollmentStart?: string;

  @ApiPropertyOptional({ example: '2026-03-07', description: 'Fin de inscripciones' })
  @IsOptional()
  @IsDateString()
  enrollmentEnd?: string;

  @ApiPropertyOptional({ example: 100, description: 'Máximo de estudiantes' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  maxStudents?: number;

  @ApiPropertyOptional({ example: true, description: 'Curso visible' })
  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;
}
