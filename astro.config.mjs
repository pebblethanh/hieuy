import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// The public address, used for canonical links, social previews and the sitemap.
// On Vercel it comes from the project's production domain automatically; set SITE_URL to override
// (it is set to https://hieuroi.vercel.app, so the old hieuy.vercel.app is never picked).
const site =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:4321");

export default defineConfig({
  site,
  trailingSlash: "never",
  build: { format: "file", inlineStylesheets: "never" },
  integrations: [
    sitemap({ filter: (page) => !/\/(so-tay|on-tap|dang-nhap|404)$/.test(page.replace(/\/$/, "")) }),
  ],
});
