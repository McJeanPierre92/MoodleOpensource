import { SetMetadata } from '@nestjs/common';

export const PUBLIC_KEY = 'is_public';

/**
 * Marca un handler o controller como público (sin autenticación JWT).
 */
export const Public = () => SetMetadata(PUBLIC_KEY, true);
