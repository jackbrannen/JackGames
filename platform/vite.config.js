import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

// Dev: Vite serves the app on 3430 with hot reload and forwards /api (and
// the room sockets) to `wrangler dev` on 3433. Production: `vite build`
// writes dist/, which the Worker serves.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3430,
    host: true,          // reachable from phones on the same Wi-Fi
    strictPort: true,
    proxy: {
      "/api": { target: "http://localhost:3433", ws: true },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  test: {
    include: ["games/**/*.test.js", "tests/**/*.test.js"],
  },
})
