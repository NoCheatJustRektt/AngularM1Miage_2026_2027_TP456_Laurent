// Seul fichier du serveur qui lit process.env (voir docs/CONVENTIONS.md, « Back-end »).
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';

import { z } from 'zod';

const DEFAULT_CORS_ORIGIN = 'http://localhost:4200';
const JWT_SECRET_MIN_LENGTH = 32;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    MONGODB_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'Doit commencer par mongodb:// ou mongodb+srv://')
      .optional(),
    CORS_ORIGIN: z.url().optional(),
    STORAGE_DRIVER: z.enum(['memory', 'supabase']).default('memory'),
    SUPABASE_URL: z.url().optional(),
    // Clé « service_role » : tous les droits sur le stockage, uniquement côté serveur.
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    SUPABASE_BUCKET: z.string().min(1).default('studyshare-files'),
    JWT_SECRET: z
      .string()
      .min(JWT_SECRET_MIN_LENGTH, `Au moins ${JWT_SECRET_MIN_LENGTH} caractères`)
      .optional(),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^\d+[smhd]$/, 'Durée attendue, par exemple 7d, 12h ou 30m')
      .default('7d'),
    // Coût du hachage bcrypt : 12 en production, plus faible dans les tests pour aller vite.
    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  })
  .superRefine((values, context) => {
    if (values.STORAGE_DRIVER === 'supabase') {
      for (const key of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] as const) {
        if (!values[key]) {
          context.addIssue({
            code: 'custom',
            path: [key],
            message: 'Obligatoire avec STORAGE_DRIVER=supabase',
          });
        }
      }
    }
    if (values.NODE_ENV !== 'production') {
      return;
    }
    for (const key of ['MONGODB_URI', 'CORS_ORIGIN', 'JWT_SECRET'] as const) {
      if (!values[key]) {
        context.addIssue({ code: 'custom', path: [key], message: 'Obligatoire en production' });
      }
    }
    // En mémoire, les fichiers seraient perdus à chaque redémarrage du serveur.
    if (values.STORAGE_DRIVER !== 'supabase') {
      context.addIssue({
        code: 'custom',
        path: ['STORAGE_DRIVER'],
        message: 'Doit valoir supabase en production',
      });
    }
  })
  .transform((values) => ({
    ...values,
    CORS_ORIGIN: values.CORS_ORIGIN ?? DEFAULT_CORS_ORIGIN,
    // Hors production, sans JWT_SECRET : secret aléatoire, les sessions tombent au redémarrage.
    JWT_SECRET: values.JWT_SECRET ?? randomBytes(48).toString('base64url'),
  }));

export type Env = z.infer<typeof envSchema>;

/**
 * Valide les variables d'environnement et applique les valeurs par défaut.
 * Lève une erreur lisible si une variable manque ou est invalide, pour refuser de démarrer.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Configuration invalide :\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

// En développement, le fichier server/.env est chargé s'il existe (jamais pendant les tests).
if (process.env['NODE_ENV'] !== 'test' && existsSync('.env')) {
  process.loadEnvFile('.env');
}

export const env = parseEnv(process.env);
