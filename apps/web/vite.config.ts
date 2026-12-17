import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              // Libraries every page needs, in their own file. They change far
              // less often than app code, so a deploy that only touches the
              // app leaves this file cached in visitors' browsers. Libraries
              // that load on demand (DiceBear) are left out on purpose.
              name: "vendor",
              test: /node_modules[\\/](react|react-dom|scheduler|@tanstack)[\\/]/,
            },
            {
              // The UI kit, split from vendor to keep both under Vite's
              // 500 kB warning.
              name: "vendor-ui",
              test: /node_modules[\\/](@base-ui|@floating-ui)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    // In dev the API runs separately (PORT, default 3000); same-origin in production.
    proxy: { "/api": `http://localhost:${process.env.PORT ?? 3000}` },
  },
});
