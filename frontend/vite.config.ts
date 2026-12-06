import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "frontend",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/productos": "http://localhost:3001",
      "/pedidos": "http://localhost:3001",
    },
  },
});
