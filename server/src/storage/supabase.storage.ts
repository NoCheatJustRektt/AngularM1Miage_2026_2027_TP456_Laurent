import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { StorageService } from './storage.js';

/** La seule partie du client Supabase utilisée ici (remplaçable dans les tests). */
export type SupabaseStorageClient = Pick<SupabaseClient, 'storage'>;

/**
 * Stockage dans un bucket Supabase privé. Seul le serveur l'utilise, avec la clé service_role ;
 * le navigateur ne reçoit que des liens signés et temporaires.
 */
export class SupabaseStorage implements StorageService {
  private readonly client: SupabaseStorageClient;
  private readonly bucket: string;

  constructor(client: SupabaseStorageClient, bucket: string) {
    this.client = client;
    this.bucket = bucket;
  }

  static create(url: string, serviceRoleKey: string, bucket: string): SupabaseStorage {
    const client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return new SupabaseStorage(client, bucket);
  }

  async upload(key: string, data: Buffer, contentType: string): Promise<void> {
    const { error } = await this.files().upload(key, data, { contentType, upsert: true });
    if (error) {
      throw new Error(`Envoi vers Supabase impossible : ${error.message}`);
    }
  }

  async getDownloadUrl(
    key: string,
    downloadName: string,
    expiresInSeconds: number,
  ): Promise<string> {
    const { data, error } = await this.files().createSignedUrl(key, expiresInSeconds, {
      download: downloadName,
    });
    if (error || !data) {
      throw new Error(
        `Lien de téléchargement Supabase impossible : ${error?.message ?? 'inconnu'}`,
      );
    }
    return data.signedUrl;
  }

  async delete(keys: string[]): Promise<void> {
    if (keys.length === 0) {
      return;
    }
    const { error } = await this.files().remove(keys);
    if (error) {
      throw new Error(`Suppression dans Supabase impossible : ${error.message}`);
    }
  }

  async isHealthy(): Promise<boolean> {
    try {
      const { error } = await this.client.storage.getBucket(this.bucket);
      return !error;
    } catch {
      return false;
    }
  }

  private files() {
    return this.client.storage.from(this.bucket);
  }
}
