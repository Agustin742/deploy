import { describe, expect, it } from "vitest";
import { provePurchase, readProof } from "./purchase-proof";

describe("proof that this browser opened the purchase", () => {
  it("reads back its own purchase", () => {
    expect(readProof(provePurchase("buy-1", "secret"), "secret")).toBe("buy-1");
  });

  it("refuses the id alone, another purchase, another secret and anything else", () => {
    const signature = provePurchase("buy-1", "secret").split(".")[1];
    for (const proof of [undefined, "", "buy-1", "buy-1.", `buy-2.${signature}`, provePurchase("buy-1", "other"), "buy-1.ñ"]) {
      expect(readProof(proof, "secret")).toBeNull();
    }
  });
});
