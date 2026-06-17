import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOrganizationDto {
  @ApiProperty({ example: 'Universidad Nacional', description: 'Nombre de la organización' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'universidad-nacional', description: 'Slug único (minúsculas, números y guiones)' })
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(/^[a-z0-9-]+$/, { message: 'slug solo permite minúsculas, números y guiones' })
  slug!: string;

  @ApiPropertyOptional({ example: 'universidad.edu.ar', description: 'Dominio de la organización' })
  @IsOptional()
  @IsString()
  domain?: string;
}

export class UpdateOrganizationDto {
  @ApiPropertyOptional({ example: 'Universidad Nacional', description: 'Nombre de la organización' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 'universidad.edu.ar', description: 'Dominio' })
  @IsOptional()
  @IsString()
  domain?: string;

  @ApiPropertyOptional({ example: true, description: 'Organización activa' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  settings?: Record<string, unknown>;
}
