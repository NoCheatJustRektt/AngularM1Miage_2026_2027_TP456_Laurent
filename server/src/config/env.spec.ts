import { describe, expect, it } from 'vitest';

import { parseEnv } from './env.js';

// Jamais d'identifiants dans une URI de test, même factices : les scanners de secrets
// (GitHub secret scanning) les signalent comme de vraies fuites. Domaine réservé example.net.
const FAKE_ATLAS_URI = 'mongodb+srv://cluster0.example.net/studyshare';
// Valeur de test volontairement sans allure de vrai secret.
const TEST_JWT_SECRET = 'x'.repeat(40);

describe('parseEnv', () => {
  it('applique les valeurs par défaut en développement', () => {
    const env = parseEnv({});

    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      CORS_ORIGIN: 'http://localhost:4200',
      STORAGE_DRIVER: 'memory',
      SUPABASE_BUCKET: 'studyshare-files',
      JWT_SECRET: expect.any(String),
      JWT_EXPIRES_IN: '7d',
      BCRYPT_ROUNDS: 12,
    });
  });

  it('génère un secret JWT aléatoire hors production quand il est absent', () => {
    const first = parseEnv({}).JWT_SECRET;
    const second = parseEnv({}).JWT_SECRET;

    expect(first.length).toBeGreaterThanOrEqual(32);
    expect(first).not.toBe(second);
  });

  it('convertit le port en nombre', () => {
    expect(parseEnv({ PORT: '8080' }).PORT).toBe(8080);
  });

  it('refuse un port invalide', () => {
    expect(() => parseEnv({ PORT: 'abc' })).toThrow(/PORT/);
  });

  it('refuse une chaîne MongoDB qui ne commence pas par mongodb://', () => {
    expect(() => parseEnv({ MONGODB_URI: 'http://exemple.fr' })).toThrow(/MONGODB_URI/);
  });

  it('accepte une chaîne MongoDB Atlas (mongodb+srv://)', () => {
    expect(parseEnv({ MONGODB_URI: FAKE_ATLAS_URI }).MONGODB_URI).toBe(FAKE_ATLAS_URI);
  });

  it('accepte une chaîne MongoDB locale (mongodb://)', () => {
    const uri = 'mongodb://localhost:27017/studyshare-dev';

    expect(parseEnv({ MONGODB_URI: uri }).MONGODB_URI).toBe(uri);
  });

  it('refuse un pilote de stockage inconnu', () => {
    expect(() => parseEnv({ STORAGE_DRIVER: 'ftp' })).toThrow(/STORAGE_DRIVER/);
  });

  it('refuse un secret JWT trop court', () => {
    expect(() => parseEnv({ JWT_SECRET: 'court' })).toThrow(/JWT_SECRET/);
  });

  it('refuse une durée de session mal écrite', () => {
    expect(() => parseEnv({ JWT_EXPIRES_IN: 'une semaine' })).toThrow(/JWT_EXPIRES_IN/);
  });

  it('refuse un coût bcrypt hors limites', () => {
    expect(() => parseEnv({ BCRYPT_ROUNDS: '30' })).toThrow(/BCRYPT_ROUNDS/);
  });

  it('exige MONGODB_URI, CORS_ORIGIN, JWT_SECRET et le stockage Supabase en production', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow(
      /MONGODB_URI[\s\S]*CORS_ORIGIN[\s\S]*JWT_SECRET[\s\S]*STORAGE_DRIVER/,
    );
  });

  it("exige l'adresse et la clé Supabase avec STORAGE_DRIVER=supabase", () => {
    expect(() => parseEnv({ STORAGE_DRIVER: 'supabase' })).toThrow(
      /SUPABASE_URL[\s\S]*SUPABASE_SERVICE_ROLE_KEY/,
    );
  });

  it('accepte une configuration de production complète', () => {
    const env = parseEnv({
      NODE_ENV: 'production',
      MONGODB_URI: FAKE_ATLAS_URI,
      CORS_ORIGIN: 'https://studyshare.onrender.com',
      JWT_SECRET: TEST_JWT_SECRET,
      STORAGE_DRIVER: 'supabase',
      SUPABASE_URL: 'https://projet.example.net',
      SUPABASE_SERVICE_ROLE_KEY: 'cle-de-test',
    });

    expect(env.CORS_ORIGIN).toBe('https://studyshare.onrender.com');
    expect(env.JWT_SECRET).toBe(TEST_JWT_SECRET);
    expect(env.SUPABASE_BUCKET).toBe('studyshare-files');
  });
});
