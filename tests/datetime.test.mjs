import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getPortalDateKey,
  isDateKey,
  toZonedInputValue,
  zonedWallTimeToUtc,
} from "../lib/datetime/format.ts";

const SANTIAGO = "America/Santiago";
const AMSTERDAM = "Europe/Amsterdam";

function utc(local, timeZone) {
  return zonedWallTimeToUtc(local, timeZone)?.toISOString() ?? null;
}

test("isDateKey accepts the value of a date input", () => {
  assert.equal(isDateKey("2026-12-26"), true);
  assert.equal(isDateKey("2028-02-29"), true);
});

test("isDateKey rejects malformed and impossible dates", () => {
  for (const value of [
    "",
    "26-12-2026",
    "2026-1-5",
    "2026-12-26T10:00",
    "2026-13-01",
    "2026-02-30",
    "2027-02-29",
    "dddd-dd-dd",
  ]) {
    assert.equal(isDateKey(value), false, value);
  }
});

test("wall times convert to UTC in both meeting zones", () => {
  assert.equal(utc("2026-11-04T11:00", SANTIAGO), "2026-11-04T14:00:00.000Z");
  assert.equal(utc("2026-11-04T15:00", AMSTERDAM), "2026-11-04T14:00:00.000Z");
  assert.equal(utc("2026-07-01T11:00", SANTIAGO), "2026-07-01T15:00:00.000Z");
  assert.equal(utc("2026-07-01T17:00", AMSTERDAM), "2026-07-01T15:00:00.000Z");
});

test("a time skipped when the clocks go forward is rejected", () => {
  assert.equal(utc("2027-03-28T02:30", AMSTERDAM), null);
  assert.equal(utc("2026-09-06T00:30", SANTIAGO), null);
});

test("a time repeated when the clocks go back uses the earlier instant", () => {
  assert.equal(utc("2026-10-25T02:30", AMSTERDAM), "2026-10-25T00:30:00.000Z");
  assert.equal(utc("2026-04-04T23:30", SANTIAGO), "2026-04-05T02:30:00.000Z");
});

test("malformed wall times are rejected", () => {
  assert.equal(utc("", SANTIAGO), null);
  assert.equal(utc("2026-11-04", SANTIAGO), null);
  assert.equal(utc("2026-02-30T10:00", SANTIAGO), null);
});

test("an instant survives the round trip through the input value", () => {
  const iso = "2026-11-04T14:00:00.000Z";
  assert.equal(toZonedInputValue(iso, AMSTERDAM), "2026-11-04T15:00");
  assert.equal(utc(toZonedInputValue(iso, AMSTERDAM), AMSTERDAM), iso);
});

test("the portal date is the Santiago calendar date", () => {
  assert.equal(getPortalDateKey(new Date("2026-11-04T02:00:00Z")), "2026-11-03");
  assert.equal(getPortalDateKey(new Date("2026-11-04T12:00:00Z")), "2026-11-04");
});
