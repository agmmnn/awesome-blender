/// <reference types="vite/client" />
import * as React from "react";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from "@tanstack/react-router";
import { Analytics } from "@vercel/analytics/react";
import { polyfillCountryFlagEmojis } from "country-flag-emoji-polyfill";
import flagFontUrl from "country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url";
import { LOCALE_META, resolveLocale } from "@/lib/i18n";
import { OG_IMAGE_URL, SITE_NAME } from "@/lib/seo";
import appCss from "@/styles/app.css?url";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource-variable/unbounded/wght.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "color-scheme", content: "light dark" },
      {
        name: "theme-color",
        media: "(prefers-color-scheme: light)",
        content: "#f6f1e8",
      },
      {
        name: "theme-color",
        media: "(prefers-color-scheme: dark)",
        content: "#1d1d1d",
      },
      {
        name: "robots",
        content:
          "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      },
      {
        title:
          "Awesome Blender — Curated Directory of Add-ons, Assets & Tools",
      },
      {
        name: "description",
        content:
          "A curated directory of downloadable Blender add-ons, official extensions, 3D assets, HDRIs, and standalone tools.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:image", content: OG_IMAGE_URL },
      {
        property: "og:image:alt",
        content: "Awesome Blender curated directory preview",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE_URL },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://avatars.githubusercontent.com" },
      { rel: "preconnect", href: "https://github.com" },
      { rel: "preconnect", href: "https://www.google.com" },
      { rel: "icon", href: "/imgs/blender.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/logo.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      {
        rel: "alternate",
        type: "application/rss+xml",
        title: "Awesome Blender — Recently Added",
        href: "/feed.xml",
      },
      { rel: "alternate", type: "text/plain", href: "/llms.txt" },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  const rawLang = useRouterState({
    select: (s) => (s.location.search as { lang?: string } | undefined)?.lang,
  });
  const htmlLang = LOCALE_META[resolveLocale(rawLang)].htmlLang;

  // Windows has no flag emoji; load a small flag-only font there, from our own origin.
  React.useEffect(() => {
    polyfillCountryFlagEmojis("Twemoji Country Flags", flagFontUrl);
  }, []);

  return (
    <html lang={htmlLang} suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var d=document.documentElement;var m=document.querySelector('meta[name="color-scheme"]');var st=localStorage.getItem("blender-shading");if(st!=="solid"&&st!=="material"&&st!=="wireframe")st=window.matchMedia("(prefers-color-scheme: light)").matches?"material":"solid";d.dataset.shading=st;d.dataset.theme=st==="material"?"light":"dark";if(m)m.content=st==="material"?"light":"dark";}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen bg-background text-foreground font-sans antialiased selection:bg-primary selection:text-primary-foreground">
        <Outlet />
        <Analytics />
        <Scripts />
      </body>
    </html>
  );
}
