import { describe, expect, it } from "vitest";
import { openFirstInRow } from "./objective-order";

const ids = ["a", "b", "c", "d", "e"];

describe("openFirstInRow", () => {
  it("moves the open card to the start of the row it was in", () => {
    expect(openFirstInRow(ids, "b", 2)).toEqual(["b", "a", "c", "d", "e"]);
    expect(openFirstInRow(ids, "e", 3)).toEqual(["a", "b", "c", "e", "d"]);
    expect(openFirstInRow(ids, "d", 2)).toEqual(["a", "b", "d", "c", "e"]);
  });

  it("keeps the order when the card already starts its row, nothing is open or there is one column", () => {
    expect(openFirstInRow(ids, "c", 2)).toEqual(ids);
    expect(openFirstInRow(ids, null, 3)).toEqual(ids);
    expect(openFirstInRow(ids, "d", 1)).toEqual(ids);
    expect(openFirstInRow(ids, "zz", 2)).toEqual(ids);
  });
});
