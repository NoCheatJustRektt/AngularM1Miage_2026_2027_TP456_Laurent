// Configuration de production (remplacée par environment.development.ts avec `ng serve`).
export const environment = {
  production: true,
  // Adresse du service « studyshare-api » de render.yaml. Si Render lui donne un autre nom
  // (nom déjà pris), la reporter ici et dans CORS_ORIGIN (docs/DEPLOIEMENT.md).
  apiUrl: 'https://studyshare-api-6vw7.onrender.com/api',
};
