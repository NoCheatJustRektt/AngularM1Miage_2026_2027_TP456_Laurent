import { beforeEach, describe, expect, it } from 'vitest';

import { getStorage } from './index.js';
import { MEMORY_DOWNLOAD_PATH, MemoryStorage } from './memory.storage.js';

describe('MemoryStorage', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('enregistre un fichier et son type', async () => {
    await storage.upload('users/u1/a.pdf', Buffer.from('%PDF-1.7'), 'application/pdf');

    expect(storage.get('users/u1/a.pdf')).toEqual({
      data: Buffer.from('%PDF-1.7'),
      contentType: 'application/pdf',
    });
  });

  it('remplace un fichier envoyé deux fois sous la même clé', async () => {
    await storage.upload('users/u1/a.png', Buffer.from('v1'), 'image/png');
    await storage.upload('users/u1/a.png', Buffer.from('v2'), 'image/png');

    expect(storage.get('users/u1/a.png')?.data.toString()).toBe('v2');
  });

  async function signedLink(ttlSeconds = 300) {
    await storage.upload('users/u1/a.pdf', Buffer.from('x'), 'application/pdf');
    const url = new URL(
      await storage.getDownloadUrl('users/u1/a.pdf', 'Fiche SQL.pdf', ttlSeconds),
      'http://localhost',
    );
    return {
      url,
      download: url.searchParams.get('download') ?? '',
      expires: url.searchParams.get('expires') ?? '',
      signature: url.searchParams.get('signature') ?? '',
    };
  }

  it("génère un lien signé vers l'API, avec le nom proposé et une expiration", async () => {
    const { url, download, expires, signature } = await signedLink();

    expect(url.pathname).toBe(`${MEMORY_DOWNLOAD_PATH}/users%2Fu1%2Fa.pdf`);
    expect(download).toBe('Fiche SQL.pdf');
    expect(Number(expires)).toBeGreaterThan(Date.now());
    expect(signature).not.toBe('');
  });

  it('relit le fichier à partir d’un lien valide', async () => {
    const { download, expires, signature } = await signedLink();

    expect(storage.readSignedFile('users/u1/a.pdf', download, expires, signature)?.data).toEqual(
      Buffer.from('x'),
    );
  });

  it('refuse un lien modifié ou expiré', async () => {
    const { download, expires, signature } = await signedLink();
    const expired = await signedLink(-1);

    expect(storage.readSignedFile('users/u1/b.pdf', download, expires, signature)).toBeNull();
    expect(storage.readSignedFile('users/u1/a.pdf', 'autre.pdf', expires, signature)).toBeNull();
    expect(storage.readSignedFile('users/u1/a.pdf', download, expires, 'faux')).toBeNull();
    expect(
      storage.readSignedFile(
        'users/u1/a.pdf',
        expired.download,
        expired.expires,
        expired.signature,
      ),
    ).toBeNull();
  });

  it("refuse de générer une URL pour un fichier qui n'existe pas", async () => {
    await expect(
      storage.getDownloadUrl('users/u1/absent.pdf', 'absent.pdf', 300),
    ).rejects.toThrow();
  });

  it('supprime des fichiers et ignore les clés inexistantes', async () => {
    await storage.upload('users/u1/a.pdf', Buffer.from('a'), 'application/pdf');
    await storage.upload('users/u1/b.pdf', Buffer.from('b'), 'application/pdf');

    await storage.delete(['users/u1/a.pdf', 'users/u1/inconnu.pdf']);

    expect(storage.get('users/u1/a.pdf')).toBeUndefined();
    expect(storage.get('users/u1/b.pdf')).toBeDefined();
  });

  it('se déclare disponible', async () => {
    expect(await storage.isHealthy()).toBe(true);
  });
});

describe('getStorage', () => {
  it('renvoie toujours la même instance, en mémoire pendant les tests', () => {
    expect(getStorage()).toBeInstanceOf(MemoryStorage);
    expect(getStorage()).toBe(getStorage());
  });
});
