import { describe, expect, it } from "vitest";
import { checkEvent, companyLabel, dateParts, eventsToday, goingLabel, jpegData, MAX_IMAGE, whenLabel, whereLabel } from "./event";

const good = { name: " Noche de código ", date: "2027-01-21", time: "19:00", online: false, place: "Buenos Aires", link: "https://example.com/e", hostGoing: true };
const TODAY = "2026-12-16";
const issues = (patch: object) => checkEvent({ ...good, ...patch }, TODAY).issues;

describe("checkEvent", () => {
  it("cleans a complete event", () => {
    expect(checkEvent(good, TODAY)).toEqual({ fields: { ...good, name: "Noche de código" }, issues: {} });
  });

  it("names every field that is missing", () => {
    expect(checkEvent({}, TODAY).issues).toEqual({ name: "missing", date: "missing", place: "missing", link: "missing" });
    expect(checkEvent(null, TODAY).issues.name).toBe("missing");
  });

  it("needs no time, and no place when it is online", () => {
    expect(issues({ time: "" })).toEqual({});
    expect(checkEvent({ ...good, online: true }, TODAY)).toMatchObject({ fields: { place: "" }, issues: {} });
  });

  it("refuses dates that do not exist or already passed, but takes today", () => {
    expect(issues({ date: "2027-02-30" }).date).toBe("invalid");
    expect(issues({ date: "2026-12-15" }).date).toBe("past");
    expect(issues({ date: TODAY })).toEqual({});
    expect(issues({ time: "25:00" }).time).toBe("invalid");
  });

  it("takes only web links", () => {
    expect(issues({ link: "javascript:alert(1)" }).link).toBe("invalid");
    expect(issues({ link: "example.com" }).link).toBe("invalid");
  });

  it("limits the length of the texts", () => {
    expect(issues({ name: "x".repeat(121), place: "x".repeat(121), link: `https://e.com/${"x".repeat(500)}` })).toEqual({ name: "long", place: "long", link: "long" });
  });
});

describe("jpegData", () => {
  it("takes a JPEG data URL and nothing else", () => {
    expect(jpegData("data:image/jpeg;base64,/9j/AAAA")).toBe("/9j/AAAA");
    expect(jpegData("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(jpegData("data:image/jpeg;base64,PHN2Zz4=")).toBeNull();
    expect(jpegData(`data:image/jpeg;base64,/9j/${"A".repeat(MAX_IMAGE)}`)).toBeNull();
    expect(jpegData(undefined)).toBeNull();
  });
});

describe("labels", () => {
  it("says when and where", () => {
    expect(whenLabel({ date: "2027-01-21", time: "19:00" })).toBe("Jueves 21 de enero, 19:00");
    expect(whenLabel({ date: "2027-01-21", time: "" })).toBe("Jueves 21 de enero");
    expect(whenLabel({ date: "", time: "" })).toBe("");
    expect(dateParts("2027-02-05")).toEqual({ day: "5", month: "febrero" });
    expect(whereLabel({ online: true, place: "", time: "10:00" })).toBe("Online, hora de Argentina");
    expect(whereLabel({ online: false, place: "Lima", time: "10:00" })).toBe("Lima");
  });

  it("counts people, and says nothing while nobody goes", () => {
    expect([goingLabel(0), goingLabel(1), goingLabel(13)]).toEqual(["", "Va 1 persona de Somos Deploy", "Van 13 personas de Somos Deploy"]);
    expect(companyLabel({ hostGoing: true, going: 13 })).toBe("Va Francisca y 12 más de la comunidad.");
    expect(companyLabel({ hostGoing: true, going: 1 })).toBe("Va Francisca.");
    expect(companyLabel({ hostGoing: false, going: 2 })).toBe("Van 2 de la comunidad.");
    expect(companyLabel({ hostGoing: false, going: 0 })).toBe("");
  });

  it("keeps the day of Argentina late at night", () => {
    expect(eventsToday(new Date("2027-01-22T01:30:00Z"))).toBe("2027-01-21");
  });
});
