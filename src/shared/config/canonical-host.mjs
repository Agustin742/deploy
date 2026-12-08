// Plain JavaScript because next.config.mjs imports it (see the note there).

/**
 * Hostinger serves the app on both somosdeploy.com and www.somosdeploy.com. Better Auth trusts only the
 * BETTER_AUTH_URL origin (the bare domain), so a magic-link request sent from www fails with INVALID_ORIGIN.
 * One canonical host avoids that, and keeps the session cookie on the domain the emailed links open.
 */
export function canonicalHostRedirects() {
  return [
    {
      source: "/:path*",
      has: [{ type: "host", value: "www.somosdeploy.com" }],
      destination: "https://somosdeploy.com/:path*",
      permanent: true,
    },
  ];
}
