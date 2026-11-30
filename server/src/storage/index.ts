import { env } from '../config/env.js';
import { MemoryStorage } from './memory.storage.js';
import type { StorageService } from './storage.js';
import { SupabaseStorage } from './supabase.storage.js';

let storage: StorageService | undefined;

function createStorage(): StorageService {
  switch (env.STORAGE_DRIVER) {
    case 'memory':
      return new MemoryStorage();
    case 'supabase':
      // Présence de l'URL et de la clé vérifiée par config/env.ts.
      return SupabaseStorage.create(
        env.SUPABASE_URL ?? '',
        env.SUPABASE_SERVICE_ROLE_KEY ?? '',
        env.SUPABASE_BUCKET,
      );
  }
}

/** Le service de stockage choisi par STORAGE_DRIVER (une seule instance pour tout le serveur). */
export function getStorage(): StorageService {
  storage ??= createStorage();
  return storage;
}

export type { StorageService } from './storage.js';
