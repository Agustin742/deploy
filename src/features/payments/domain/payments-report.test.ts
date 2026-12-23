import { describe, expect, it } from "vitest";
import { paymentsReport, paymentState, type PaymentRow, type RunningSubscription } from "./payments-report";

const NOW = new Date("2027-01-10T12:00:00Z");
const row = (patch: Partial<PaymentRow> = {}): PaymentRow => ({
  id: "1",
  email: "ana@x.com",
  planId: "training",
  amount: 350_000,
  received: 335_650,
  status: "approved",
  counted: true,
  granted: true,
  at: NOW,
  access: { role: "admin", hasEnd: true },
  ...patch,
});
const running = (patch: Partial<RunningSubscription> = {}): RunningSubscription => ({ email: "ana@x.com", planId: "solo", role: "member", access: { role: "member", hasEnd: true }, ...patch });
const kinds = (rows: PaymentRow[], subscriptions: RunningSubscription[] = []) => paymentsReport(rows, subscriptions, NOW).attention.map(({ kind }) => kind);

describe("what the founders have to do", () => {
  it("is nothing when the payment gave its access", () => {
    expect(kinds([row(), row({ id: "2", planId: "session", granted: false, access: { role: "member", hasEnd: false } })], [running()])).toEqual([]);
  });

  it("asks to make a coach of a client who paid the training, until it is done or the money goes back", () => {
    const client = row({ granted: false, access: { role: "member", hasEnd: true } });
    expect(kinds([client])).toEqual(["make_coach"]);
    expect(kinds([{ ...client, access: { role: "admin", hasEnd: false } }])).toEqual([]);
    expect(kinds([{ ...client, access: null }])).toEqual([]);
    expect(kinds([{ ...client, status: "refunded", counted: false }])).toEqual([]);
  });

  it("shows a payment below the price", () => {
    expect(kinds([row({ amount: 1_000, counted: false, granted: false, access: null })])).toEqual(["short"]);
  });

  it("shows subscriptions that give nothing, and two of the same person once", () => {
    expect(kinds([], [running({ access: { role: "member", hasEnd: false } })])).toEqual(["needless"]);
    expect(kinds([], [running({ access: { role: "admin", hasEnd: true } })])).toEqual(["needless"]);
    expect(kinds([], [running(), running({ planId: "coach-month", role: "member" }), running()])).toEqual(["twice"]);
  });
});

it("adds up only what counts this month, by the Argentine calendar", () => {
  const { month, payments } = paymentsReport(
    [
      row({ id: "old", at: new Date("2027-01-01T02:00:00Z") }), // still December in Argentina
      row({ id: "a", amount: 51_000, received: 48_909, at: new Date("2027-01-01T04:00:00Z") }),
      row({ id: "b", amount: 25_000, received: 24_000 }),
      row({ id: "back", status: "refunded", counted: false }),
    ],
    [],
    NOW,
  );
  expect(month).toEqual({ charged: 76_000, received: 72_909 });
  expect(payments.at(-1)?.id).toBe("old");
});

it.each([
  ["approved", true, "paid"],
  ["approved", false, "short"],
  ["refunded", false, "returned"],
  ["charged_back", false, "disputed"],
  ["rejected", false, "refused"],
  ["in_process", false, "pending"],
] as const)("%s, counted %s: %s", (status, counted, state) => {
  expect(paymentState({ status, counted })).toBe(state);
});
