import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import process from "node:process";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/NotasIA/" : "/",
  plugins: [react(), tailwindcss()],
});
