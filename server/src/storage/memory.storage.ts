import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import type { StorageService } from './storage.js';

export interface StoredFile {
  data: Buffer;
  contentType: string;
}

/** Adresse (sur l'API) où sont servis les fichiers du stockage en mémoire. */
export const MEMORY_DOWNLOAD_PATH = '/api/storage/memory';

/**
 * Stockage en mémoire, pour les tests et le développement sans compte cloud.
 * Comme Supabase, il délivre des liens de téléchargement signés et temporaires,
 * servis par l'API elle-même (voir memory-download.routes.ts).
 */
export class MemoryStorage implements StorageService {
  private readonly files = new Map<string, StoredFile>();
  private readonly signingKey = randomBytes(32);

  async upload(key: string, data: Buffer, contentType: string): Promise<void> {
    this.files.set(key, { data: Buffer.from(data), contentType });
  }

  async getDownloadUrl(
    key: string,
    downloadName: string,
    expiresInSeconds: number,
  ): Promise<string> {
    if (!this.files.has(key)) {
      throw new Error(`Fichier absent du stockage : ${key}`);
    }
    const expires = String(Date.now() + expiresInSeconds * 1000);
    const query = new URLSearchParams({
      download: downloadName,
      expires,
      signature: this.sign(key, downloadName, expires),
    });
    return `${MEMORY_DOWNLOAD_PATH}/${encodeURIComponent(key)}?${query.toString()}`;
  }

  async delete(keys: string[]): Promise<void> {
    for (const key of keys) {
      this.files.delete(key);
    }
  }

  async isHealthy(): Promise<boolean> {
    return true;
  }

  /** Le fichier désigné par un lien signé, ou null si le lien est faux, modifié ou expiré. */
  readSignedFile(
    key: string,
    downloadName: string,
    expires: string,
    signature: string,
  ): StoredFile | null {
    const expected = Buffer.from(this.sign(key, downloadName, expires));
    const received = Buffer.from(signature);
    const isSignatureValid =
      expected.length === received.length && timingSafeEqual(expected, received);
    if (!isSignatureValid || Number(expires) < Date.now()) {
      return null;
    }
    return this.files.get(key) ?? null;
  }

  /** Pour les tests : le fichier stocké sous cette clé, s'il existe. */
  get(key: string): StoredFile | undefined {
    return this.files.get(key);
  }

  /** Pour les tests : les clés de tous les fichiers stockés. */
  keys(): string[] {
    return [...this.files.keys()];
  }

  /** Pour les tests : vide le stockage. */
  clear(): void {
    this.files.clear();
  }

  private sign(key: string, downloadName: string, expires: string): string {
    return createHmac('sha256', this.signingKey)
      .update(`${key}\n${downloadName}\n${expires}`)
      .digest('base64url');
  }
}
