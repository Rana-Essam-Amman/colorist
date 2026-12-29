import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg"],
      manifest: {
        name: "Colorist — مساعد الصبغة الاحترافي",
        short_name: "Colorist",
        description: "تشخيص الشعر وتنظيم خدمات الصبغة وتعلّم نتائج الصالون.",
        lang: "ar",
        dir: "rtl",
        display: "standalone",
        start_url: "/",
        scope: "/",
        background_color: "#f5f4ef",
        theme_color: "#172b28",
        icons: [
          {
            src: "/favicon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any"
          }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        cleanupOutdatedCaches: true,
        navigateFallback: "index.html"
      },
      devOptions: { enabled: false }
    })
  ],
  build: { sourcemap: false }
});
