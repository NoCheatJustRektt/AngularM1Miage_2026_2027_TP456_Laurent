// Règles des comptes utilisateurs, partagées par les formulaires Angular et la validation du serveur.

export const USER_ROLES = ['user', 'moderator'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
/** Lettres minuscules non accentuées, chiffres, point, tiret bas et tiret. */
export const USERNAME_PATTERN = /^[a-z0-9._-]+$/;

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignore tout ce qui dépasse 72 octets : on reste en dessous. */
export const PASSWORD_MAX_LENGTH = 64;
/** Au moins une lettre et au moins un chiffre. */
export const PASSWORD_PATTERN = /^(?=.*\p{L})(?=.*\d).+$/u;

export const PROGRAM_MAX_LENGTH = 60;
export const BIO_MAX_LENGTH = 300;
