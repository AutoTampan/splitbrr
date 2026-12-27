import { describe, expect, it } from "vitest";
import { initials, percentOf, typedPercent } from "./format";

describe("typing a percentage", () => {
  it.each([
    ["10", "10"],
    ["", ""],
    ["12.5", "12,5"],
    ["12,", "12,"],
    ["010", "10"],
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
