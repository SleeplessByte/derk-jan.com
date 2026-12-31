// @ts-check
import { defineConfig, envField, fontProviders } from "astro/config";

import react from "@astrojs/react";
import mdx from "@astrojs/mdx";
import netlify from "@astrojs/netlify";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerMetaHighlight,
} from "@shikijs/transformers";

import { remarkReadingTime } from "./remark-reading-time.mjs";
import { remarkIngredients } from "./src/components/Recipes/remark-ingredients.ts";
import { unified } from "@astrojs/markdown-remark";

// Shared by link only, so not in the sitemap.
const UNLISTED = ["/prototypes/", "/recipes", "/events/2026-nye"];

// https://astro.build/config
export default defineConfig({
  site: "https://derk-jan.com",
  adapter: netlify({
    imageCDN: false,
    devFeatures: {
      environmentVariables: true,
      images: false,
      edgeFunctions: false,
    },
  }),
  env: {
    // All optional: a missing one must never stop a deploy of the whole site.
    schema: {
      OWNER_EMAIL: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
      SMTP_URL: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
      MAIL_FROM: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
    },
  },
  // Only loaded by pages that use <Font>.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Libre Caslon Display",
      cssVariable: "--font-caslon-display",
      weights: [400],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["Georgia", "serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Libre Caslon Text",
      cssVariable: "--font-caslon-text",
      weights: [400, 700],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["Georgia", "serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Gelasio",
      cssVariable: "--font-gelasio",
      weights: [400],
      styles: ["italic"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["Georgia", "serif"],
    },
  ],
  markdown: {
    syntaxHighlight: {
      type: "shiki",
    },
    shikiConfig: {
      theme: "github-dark",
      transformers: [
        transformerNotationDiff(),
        transformerNotationHighlight(),
        transformerMetaHighlight(),
      ],
    },
    processor: unified({
      remarkPlugins: [remarkReadingTime, remarkIngredients],
    }),
  },
  vite: {
    plugins: [tailwindcss()],
    // Without this, Vite finds it on the first visit, and breaks that page.
    optimizeDeps: {
      include: ["astro/actions/runtime/entrypoints/client.js"],
    },
  },
  integrations: [
    react(),
    mdx({ syntaxHighlight: "shiki" }),
    sitemap({
      filter: (page) =>
        !UNLISTED.some((prefix) => new URL(page).pathname.startsWith(prefix)),
    }),
  ],
});
