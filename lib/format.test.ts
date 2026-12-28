import { describe, expect, it } from "vitest";
import { initials, number, percent, percentOf, rate, rupiah, typedPercent } from "./format";

it("writes amounts the Indonesian way", () => {
  expect(number(1_234_567)).toBe("1.234.567");
  expect(number(-500)).toBe("−500");
  expect(number(0)).toBe("0");
  expect(rupiah(96_000)).toBe("Rp96.000");
  expect(rupiah(-96_000)).toBe("−Rp96.000");
  expect(percent(23.611)).toBe("23,6%");
  expect(percent(25)).toBe("25,0%");
});

it.each([
  [26_400, 264_000, "10%"],
  [7_500, 100_000, "7,5%"],
  // Rounded by the restaurant, so a Rupiah off.
  [1_001, 10_000, "10%"],
  [999, 10_000, "10%"],
  [1_002, 10_000, null],
  [998, 10_000, null],
  [10_000, 10_000, "100%"],
  [1, 10_000, null],
  [0, 10_000, null],
  [-1_000, 10_000, null],
  [1_000, 0, null],
])("recognises %i of %i as %s", (amount, base, shown) => {
  expect(rate(amount, base)).toBe(shown);
});

describe("typing a percentage", () => {
  it.each([
    ["10", "10"],
    ["", ""],
    ["12.5", "12,5"],
    ["12,", "12,"],
    ["010", "10"],
    ["0010", "10"],
    ["0,5", "0,5"],
    ["100", "100"],
  ])("accepts %j as %j", (typed, kept) => {
    expect(typedPercent(typed)).toBe(kept);
  });

  it.each(["101", "100,5", "1,234", "-5", "abc", "1,2,3", ","])("ignores %j", (typed) => {
    expect(typedPercent(typed)).toBeNull();
  });
});

it.each([
  ["Raka", "Ra"],
  ["Z", "Z"],
  ["R🔥", "R🔥"],
  ["👨‍👩‍👧‍👦 Keluarga", "👨‍👩‍👧‍👦"],
])("shortens %s to %s", (name, short) => {
  expect(initials(name)).toBe(short);
});

it.each([
  ["10", 264_000, 26_400],
  ["12,5", 20_000, 2_500],
  ["12,", 100_000, 12_000],
  ["33,33", 10_001, 3_333],
  ["", 264_000, 0],
  ["100", 9_999, 9_999],
])("takes %s%% of %i as %i", (text, base, amount) => {
  expect(percentOf(text, base)).toBe(amount);
});
