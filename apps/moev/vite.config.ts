import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { psapeApi } from "../../packages/server/src/vite";
export default defineConfig({plugins:[react(),tailwind(),psapeApi()]});
