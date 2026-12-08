import { describe, expect, it } from "vitest";
import { canonicalHostRedirects } from "./canonical-host.mjs";

describe("canonicalHostRedirects", () => {
  it("sends every www path to the bare domain, keeping the path", () => {
    expect(canonicalHostRedirects()).toEqual([
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.somosdeploy.com" }],
        destination: "https://somosdeploy.com/:path*",
        permanent: true,
      },
    ]);
  });
});
