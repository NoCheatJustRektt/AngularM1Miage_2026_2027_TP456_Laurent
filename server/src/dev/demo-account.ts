// Compte de démonstration, créé seulement quand l'API tourne en développement avec la base
// en mémoire (aucune MONGODB_URI) : on peut se connecter tout de suite, sans s'inscrire.
// Jamais avec une vraie base ni en production (voir server.ts et docs/SECURITE.md).
import { register } from '../modules/auth/auth.service.js';
import { UserModel } from '../modules/users/user.model.js';
import { updateProfile } from '../modules/users/user.service.js';

/**
 * Identifiants de démonstration, publics par nature (base locale et éphémère).
 * Ils sont aussi indiqués dans README.md, « Compte de démonstration ».
 */
export const DEMO_ACCOUNT = {
  username: 'demo.etudiant',
  email: 'demo@studyshare.test',
  password: 'Etudiant2026',
} as const;

/** Crée le compte de démonstration s'il n'existe pas encore. */
export async function ensureDemoAccount(): Promise<'created' | 'existing'> {
  if (await UserModel.exists({ email: DEMO_ACCOUNT.email })) {
    return 'existing';
  }
  const { user } = await register(DEMO_ACCOUNT);
  await updateProfile(user.id, {
    program: 'MIAGE',
    level: 'M1',
    bio: 'Compte de démonstration (base de données en mémoire).',
  });
  return 'created';
}
