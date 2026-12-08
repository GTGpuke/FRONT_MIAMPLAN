import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Configuration Vitest volontairement séparée de vite.config.ts : l'outillage de test
// ne doit rien changer au build de production ni au serveur de développement.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    css: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // Seules exclusions : le fichier de déclarations de types (aucun code exécutable) et
      // les ressources statiques (aucun fichier de code). Le point de montage main.tsx, lui,
      // EST mesuré et testé (tests/main.test.tsx) : c'est le seul endroit qui relie
      // l'application à l'ancre #root de index.html.
      exclude: ["src/vite-env.d.ts", "src/assets/**"],
      reporter: ["text-summary", "json-summary", "html"],
      reportsDirectory: "coverage",
      // Rapport écrit MÊME quand un test échoue : sans cela, la CI archive un dossier vide
      // exactement les fois où l'on a besoin de savoir ce qui était couvert.
      reportOnFailure: true,
      // PLANCHER de couverture, vérifié par la CI (npm run test:coverage). Il n'exige pas la
      // perfection, il interdit la DÉRIVE : sans lui, un écran ajouté sans test fait baisser la
      // couverture sans que rien ne le signale. À relever au fil du temps, jamais à baisser.
      // Ce qui reste non couvert est du code DÉFENSIF sans chemin depuis l'interface, justifié
      // cas par cas en tête des fichiers de tests concernés.
      // Posé juste sous la mesure : 100 % de lignes et de fonctions, 99,24 % d'instructions,
      // 99 % de branches.
      thresholds: {
        lines: 99.8,
        branches: 98.5,
        functions: 100,
        statements: 99,
      },
    },
  },
});
