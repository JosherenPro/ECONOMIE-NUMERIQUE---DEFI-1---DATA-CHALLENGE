import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Les composants, calculs et styles viennent de ../src : une seule source pour les deux versions.
export default defineConfig({
  base: "/une-page/",
  plugins: [react()],
  server: {
    port: 5174,
    fs: { allow: ["../.."] },
    proxy: { "/api": "http://127.0.0.1:8000", "/data": "http://127.0.0.1:8000" },
  },
  build: { outDir: "dist", chunkSizeWarningLimit: 1200 },
});
