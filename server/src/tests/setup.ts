// Chaque fichier de test utilise sa propre base, vidée entre deux tests, comme le stockage.
import { randomUUID } from 'node:crypto';

import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, inject } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../core/db.js';
import { getStorage } from '../storage/index.js';
import { MemoryStorage } from '../storage/memory.storage.js';

beforeAll(async () => {
  await connectDatabase(inject('mongoUri'), `test-${randomUUID()}`);
});

afterEach(async () => {
  const collections = await mongoose.connection.db?.collections();
  await Promise.all((collections ?? []).map((collection) => collection.deleteMany({})));
  const storage = getStorage();
  if (storage instanceof MemoryStorage) {
    storage.clear();
  }
});

afterAll(async () => {
  await mongoose.connection.db?.dropDatabase();
  await disconnectDatabase();
});
