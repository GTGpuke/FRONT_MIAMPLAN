import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Cible de navigateurs écrite en clair : la cible par défaut de Vite monte à chaque version
  // majeure, et écarterait sans le dire des navigateurs encore en service (Chrome 109, dernière
  // version sous Windows 7 et 8.1). Le CSS y perdrait aussi des règles que le minificateur retire
  // dès que la cible connaît leur équivalent standard (:-webkit-autofill).
  build: {
    target: ["chrome107", "edge107", "firefox104", "safari16"],
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
