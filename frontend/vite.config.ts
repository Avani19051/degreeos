import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

const proxy = { "/api": process.env.BACKEND_URL ?? "http://127.0.0.1:8001" };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { port: 3000, host: "127.0.0.1", proxy },
  preview: { port: 3000, host: "127.0.0.1", proxy },
  build: { chunkSizeWarningLimit: 900 }, // three.js, loaded only when the landing hero needs it
});
