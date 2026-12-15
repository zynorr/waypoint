import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig(() => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
    },
  },
  build: {
    // Emit to the repository root so a static host that defaults to `dist`
    // finds the bundle without any project-settings step. `emptyOutDir` is
    // required because the output sits outside this package's root.
    outDir: path.resolve(import.meta.dirname, "../../dist"),
    emptyOutDir: true,
  },
}));

