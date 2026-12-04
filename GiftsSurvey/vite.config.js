import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

// Dev: Vite serves the app on 3424 with hot reload and forwards /api (and
// the room sockets) to `wrangler dev` on 3434. Production: `vite build`
// writes dist/, which the Worker serves.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3424,
    host: true,          // reachable from phones on the same Wi-Fi
    strictPort: true,
    proxy: {
      "/api": { target: "http://localhost:3434", ws: true },
    },
  },
  build: { outDir: "dist", emptyOutDir: true },
  test: { include: ["tests/**/*.test.js"] },
})
