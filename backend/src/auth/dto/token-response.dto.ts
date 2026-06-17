export class TokenResponseDto {
  accessToken!: string;
  refreshToken!: string;
  expiresIn!: number;
  tokenType: string = 'Bearer';
}

export class MeResponseDto {
  id!: string;
  email!: string;
  firstName!: string;
  lastName!: string;
  avatarUrl?: string | null;
  organizations!: Array<{
    id: string;
    name: string;
    slug: string;
    role: string;
  }>;
  effectivePermissions!: string[];
}
