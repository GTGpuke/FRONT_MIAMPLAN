/// <reference types="vite/client" />

// Les variables du front, figées dans le bundle au build (README, « Configuration »).
interface ImportMetaEnv {
  // Adresse du backend, vide en production : le navigateur appelle /api, et nginx relaie.
  readonly VITE_API_URL?: string;
  // Clé applicative, identique à APP_KEY du backend.
  readonly VITE_APP_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
