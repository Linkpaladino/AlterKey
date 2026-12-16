import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, "index.html"),
        settings: resolve(root, "settings.html"),
        variants: resolve(root, "variants.html"),
        shadows: resolve(root, "shadows.html"),
        library: resolve(root, "library.html"),
      },
    },
  },
  server: {
    cors: {
      origin: ["https://owlbear.rodeo", "https://www.owlbear.rodeo"],
    },
  },
});
