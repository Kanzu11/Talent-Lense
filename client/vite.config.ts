import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const clientEnv = loadEnv(mode, process.cwd(), "");
  const serverEnv = loadEnv(mode, path.resolve(__dirname, "../server"), "");
  const serverPort = serverEnv.PORT || "4000";
  // Local dev only: where Vite forwards /api requests when VITE_API_URL is not set.
  const proxyTarget =
    clientEnv.VITE_DEV_API_PROXY || `http://127.0.0.1:${serverPort}`;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5180,
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            "react-vendor": ["react", "react-dom", "react-router-dom"],
            "data-vendor": [
              "@tanstack/react-query",
              "zod",
              "react-hook-form",
              "@hookform/resolvers",
            ],
          },
        },
      },
    },
  };
});
