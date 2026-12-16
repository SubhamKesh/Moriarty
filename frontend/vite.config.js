import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom|react-router)/,
            },
            {
              name: "animation-vendor",
              test: /node_modules[\\/](gsap|motion|framer-motion)/,
            },
            {
              name: "icons-vendor",
              test: /node_modules[\\/]lucide-react/,
            },
          ],
        },
      },
    },
  },
});