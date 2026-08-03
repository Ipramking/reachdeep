import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["favicon.ico"],
      workbox: {
        skipWaiting: false,
        clientsClaim: true,
        navigateFallbackDenylist: [/^\/~oauth/],
      },
      manifest: {
        name: "DeepDive — AI Research",
        short_name: "DeepDive",
        description: "AI-powered deep research assistant",
        theme_color: "#0d0f17",
        background_color: "#0d0f17",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/research",
        icons: [
          { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "/pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "/pwa-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
