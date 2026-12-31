import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "meltoraserver-mzolryh9y-br2322307-dotcom.vercel.app",
    },
  },
});
