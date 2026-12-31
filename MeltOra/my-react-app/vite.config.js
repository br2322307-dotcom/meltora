import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "https://meltoraserver-o8oo3d973-br2322307-dotcom.vercel.app/",
    },
  },
});
