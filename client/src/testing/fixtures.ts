// Données communes aux tests du client.
import type { User } from '@studyshare/shared';

export const TEST_USER: User = {
  id: '6650f1c2a1b2c3d4e5f60718',
  username: 'lea.martin',
  email: 'lea@example.net',
  role: 'user',
  program: 'MIAGE',
  level: 'M1',
  bio: null,
  storageUsed: 5 * 1024 * 1024,
  createdAt: '2026-11-04T10:00:00.000Z',
};

export const TEST_TOKEN = 'jeton-de-test';
