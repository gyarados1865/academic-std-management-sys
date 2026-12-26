import { readFileSync } from "node:fs";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const proxy = { "/api": "http://localhost:5000" };

/** The live site's security headers, so `npm run preview` shows anything they would block. */
const { headers } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const securityHeaders = Object.fromEntries(
  headers[0].headers
    .filter(({ key }: { key: string }) => key !== "Strict-Transport-Security")
    .map(({ key, value }: { key: string; value: string }) => [key, value.replace("; upgrade-insecure-requests", "")])
);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy, headers: securityHeaders },
});
