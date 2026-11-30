// Données communes aux tests du client.
import type {
  FriendRequest,
  Group,
  MySheetsResponse,
  PublicUser,
  Sheet,
  SheetSummary,
  User,
  UserProfile,
} from '@studyshare/shared';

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

export const TEST_SHEET: Sheet = {
  id: '6650f1c2a1b2c3d4e5f60799',
  title: 'Jointures SQL',
  description: 'Les différentes jointures.',
  subject: 'computer-science',
  level: 'M1',
  tags: ['sql', 'jointures'],
  owner: {
    id: TEST_USER.id,
    username: TEST_USER.username,
    program: TEST_USER.program,
    level: TEST_USER.level,
    bio: null,
  },
  visibility: 'private',
  status: 'draft',
  archivedByModerator: false,
  files: [
    {
      id: '6650f1c2a1b2c3d4e5f60800',
      originalName: 'cours.pdf',
      mimeType: 'application/pdf',
      size: 2048,
    },
  ],
  downloadsCount: 0,
  publishedAt: null,
  createdAt: '2026-11-29T10:00:00.000Z',
  updatedAt: '2026-11-29T10:00:00.000Z',
};

export const TEST_SHEET_SUMMARY: SheetSummary = {
  id: TEST_SHEET.id,
  title: TEST_SHEET.title,
  subject: TEST_SHEET.subject,
  level: TEST_SHEET.level,
  tags: TEST_SHEET.tags,
  owner: TEST_SHEET.owner,
  visibility: TEST_SHEET.visibility,
  status: TEST_SHEET.status,
  archivedByModerator: false,
  downloadsCount: 0,
  publishedAt: null,
  createdAt: TEST_SHEET.createdAt,
  updatedAt: TEST_SHEET.updatedAt,
  fileCount: 1,
  fileTypes: ['application/pdf'],
};

export const TEST_MY_SHEETS: MySheetsResponse = {
  items: [TEST_SHEET_SUMMARY],
  page: 1,
  limit: 12,
  total: 1,
  counts: { draft: 1, published: 2, reported: 1, archived: 0 },
};

/** Un faux fichier choisi par l'utilisateur. */
export function createTestFile(name = 'cours.pdf', type = 'application/pdf', size = 1024): File {
  return new File([new Uint8Array(size)], name, { type });
}

/** Un autre étudiant, tel que les autres le voient. */
export const TEST_OTHER_USER: PublicUser = {
  id: '6650f1c2a1b2c3d4e5f60799',
  username: 'tom.dupont',
  program: 'MIAGE',
  level: 'M2',
  bio: 'Passionné de bases de données.',
};

export const TEST_FRIEND_REQUEST: FriendRequest = {
  id: '6650f1c2a1b2c3d4e5f607aa',
  user: TEST_OTHER_USER,
  createdAt: '2026-11-29T10:00:00.000Z',
};

export const TEST_USER_PROFILE: UserProfile = {
  ...TEST_OTHER_USER,
  relation: 'none',
  publicSheetsCount: 3,
};

/** Un groupe créé par TEST_USER, avec TEST_OTHER_USER comme membre. */
export const TEST_GROUP: Group = {
  id: '6650f1c2a1b2c3d4e5f607bb',
  name: 'BDD M1',
  description: 'Révisions du jeudi',
  owner: TEST_SHEET.owner,
  members: [TEST_SHEET.owner, TEST_OTHER_USER],
  createdAt: '2026-11-30T09:00:00.000Z',
};
