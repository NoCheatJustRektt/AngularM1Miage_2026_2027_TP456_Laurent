// Utilisateurs renvoyés par l'API (voir docs/APIs.md, « Objets renvoyés »).
import type { Level } from '../constants/sheet.constants.js';
import type { UserRole } from '../constants/user.constants.js';

/** Ce que tout utilisateur connecté peut voir d'un autre utilisateur. */
export interface PublicUser {
  id: string;
  username: string;
  program: string | null;
  level: Level | null;
  bio: string | null;
}

/** L'utilisateur connecté, tel qu'il se voit lui-même. */
export interface User extends PublicUser {
  email: string;
  role: UserRole;
  storageUsed: number;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Champs modifiables du profil ; `null` efface la valeur. */
export interface UpdateProfileRequest {
  program?: string | null;
  level?: Level | null;
  bio?: string | null;
}
