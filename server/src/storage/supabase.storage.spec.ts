import { describe, expect, it, vi } from 'vitest';

import { logger } from '../core/logger.js';
import { SupabaseStorage, type SupabaseStorageClient } from './supabase.storage.js';

function createFakeClient(responses: { error?: { message: string } | null } = {}) {
  const error = responses.error ?? null;
  const bucketApi = {
    upload: vi.fn(async () => ({ data: error ? null : { path: 'x' }, error })),
    createSignedUrl: vi.fn(async () => ({
      data: error ? null : { signedUrl: 'https://supabase.example.net/signed?token=abc' },
      error,
    })),
    remove: vi.fn(async () => ({ data: error ? null : [], error })),
  };
  const storageApi = {
    from: vi.fn(() => bucketApi),
    getBucket: vi.fn(async () => ({ data: error ? null : { id: 'studyshare-files' }, error })),
  };
  const client = { storage: storageApi } as unknown as SupabaseStorageClient;
  return { client, bucketApi, storageApi };
}

describe('SupabaseStorage', () => {
  it('envoie le fichier dans le bucket, avec son type', async () => {
    const { client, bucketApi, storageApi } = createFakeClient();
    const data = Buffer.from('%PDF');

    await new SupabaseStorage(client, 'studyshare-files').upload(
      'users/u1/a.pdf',
      data,
      'application/pdf',
    );

    expect(storageApi.from).toHaveBeenCalledWith('studyshare-files');
    expect(bucketApi.upload).toHaveBeenCalledWith('users/u1/a.pdf', data, {
      contentType: 'application/pdf',
      upsert: true,
    });
  });

  it('demande un lien signé qui télécharge le fichier sous son nom d’origine', async () => {
    const { client, bucketApi } = createFakeClient();

    const url = await new SupabaseStorage(client, 'bucket').getDownloadUrl(
      'users/u1/a.pdf',
      'Fiche SQL.pdf',
      300,
    );

    expect(url).toBe('https://supabase.example.net/signed?token=abc');
    expect(bucketApi.createSignedUrl).toHaveBeenCalledWith('users/u1/a.pdf', 300, {
      download: 'Fiche SQL.pdf',
    });
  });

  it('supprime plusieurs fichiers d’un coup, et rien si la liste est vide', async () => {
    const { client, bucketApi } = createFakeClient();
    const storage = new SupabaseStorage(client, 'bucket');

    await storage.delete(['a', 'b']);
    await storage.delete([]);

    expect(bucketApi.remove).toHaveBeenCalledTimes(1);
    expect(bucketApi.remove).toHaveBeenCalledWith(['a', 'b']);
  });

  it('transforme les erreurs de Supabase en exceptions', async () => {
    const { client } = createFakeClient({ error: { message: 'Bucket not found' } });
    const storage = new SupabaseStorage(client, 'bucket');

    await expect(storage.upload('k', Buffer.from('x'), 'image/png')).rejects.toThrow(
      'Bucket not found',
    );
    await expect(storage.getDownloadUrl('k', 'n', 60)).rejects.toThrow('Bucket not found');
    await expect(storage.delete(['k'])).rejects.toThrow('Bucket not found');
  });

  it('se déclare disponible seulement si le bucket répond', async () => {
    expect(await new SupabaseStorage(createFakeClient().client, 'b').isHealthy()).toBe(true);
    expect(
      await new SupabaseStorage(
        createFakeClient({ error: { message: 'down' } }).client,
        'b',
      ).isHealthy(),
    ).toBe(false);
  });

  it('écrit la cause dans les journaux quand le bucket ne répond pas', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const unreachable = createFakeClient();
    unreachable.storageApi.getBucket.mockRejectedValueOnce(new Error('fetch failed'));

    await new SupabaseStorage(
      createFakeClient({ error: { message: 'Bucket not found' } }).client,
      'studyshare-files',
    ).isHealthy();
    expect(await new SupabaseStorage(unreachable.client, 'b').isHealthy()).toBe(false);

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('studyshare-files'),
      'Bucket not found',
    );
    expect(warn).toHaveBeenCalledWith(expect.any(String), 'fetch failed');
    warn.mockRestore();
  });
});
