import { describe, expect, it } from "vitest";
import { jpegData, MAX_IMAGE } from "./jpeg";

describe("jpegData", () => {
  it("takes a JPEG data URL and nothing else", () => {
    expect(jpegData("data:image/jpeg;base64,/9j/AAAA")).toBe("/9j/AAAA");
    expect(jpegData("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(jpegData("data:image/jpeg;base64,PHN2Zz4=")).toBeNull();
    expect(jpegData(`data:image/jpeg;base64,/9j/${"A".repeat(MAX_IMAGE)}`)).toBeNull();
    expect(jpegData(undefined)).toBeNull();
  });
});
