import { Router } from 'express';

import { AppError } from '../core/errors.js';
import type { MemoryStorage } from './memory.storage.js';

/**
 * Sert les fichiers du stockage en mémoire à partir de liens signés, comme le ferait Supabase.
 * Monté seulement quand STORAGE_DRIVER=memory (développement et tests).
 */
export function createMemoryDownloadRouter(storage: MemoryStorage): Router {
  const router = Router();

  router.get('/:key', (req, res) => {
    const { download, expires, signature } = req.query;
    const file =
      typeof download === 'string' && typeof expires === 'string' && typeof signature === 'string'
        ? storage.readSignedFile(req.params.key, download, expires, signature)
        : null;
    if (!file || typeof download !== 'string') {
      throw new AppError(
        403,
        'INVALID_DOWNLOAD_LINK',
        'Lien de téléchargement invalide ou expiré.',
      );
    }
    res.attachment(download).type(file.contentType).send(file.data);
  });

  return router;
}
