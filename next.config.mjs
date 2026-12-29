// Plain JavaScript on purpose: Hostinger's build servers ship an old glibc, so Next falls back to its
// WebAssembly compiler, which cannot load a TypeScript config. Webpack is used for the same reason
// (Turbopack needs native bindings); Tailwind runs through PostCSS so it works with either bundler.

import { canonicalHostRedirects } from "./src/shared/config/canonical-host.mjs";

/** @type {import("next").NextConfig} */
const nextConfig = {
  async redirects() {
    // The training for teams had its own page before it became part of Deploy Your Business.
    return [...canonicalHostRedirects(), { source: "/equipos-ia", destination: "/negocios#equipo", permanent: true }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // A backup restore (`state.replace`) sends the whole state in one call: long CVs and job descriptions
      // of many applications can pass the 1 MB default.
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;
