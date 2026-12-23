import { expect, it } from "vitest";
import { returnUrl } from "./paths";

it("comes back to the site that sold it, and never to localhost", () => {
  expect(returnUrl("https://staging.somosdeploy.com/", "solo")).toBe("https://staging.somosdeploy.com/planes/gracias?plan=solo");
  expect(returnUrl("http://localhost:3000", "training")).toBe("https://somosdeploy.com/planes/gracias?plan=training");
});
