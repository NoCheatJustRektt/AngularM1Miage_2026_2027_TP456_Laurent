// Donne le rôle modérateur à un compte existant : npm run make-moderator -- <email>
// Il n'existe volontairement aucune route pour devenir modérateur (docs/SECURITE.md).
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../core/db.js';
import { logger } from '../core/logger.js';
import { grantModeratorRole } from '../modules/users/user.service.js';

async function main(): Promise<void> {
  const email = process.argv[2];
  if (!email) {
    throw new Error('Indiquez l’e-mail du compte : npm run make-moderator -- <email>');
  }
  if (!env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI est absente : la base en mémoire de « npm run dev » n’est pas joignable. ' +
        'Utilisez le compte modérateur de démonstration (README.md).',
    );
  }
  await connectDatabase(env.MONGODB_URI);
  try {
    const user = await grantModeratorRole(email);
    logger.info(`${user.username} est maintenant modérateur.`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : 'Échec du script make-moderator', error);
  process.exit(1);
});
