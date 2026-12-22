import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, getUpcomingEvents, todayIso } from "../src/lib/dates.js";

const now = new Date(2026, 11, 22, 0, 30); // 22.12.2026, 00:30 Ortszeit
const person = (fields) => ({ id: 1, last_name: "Test", ...fields });

test("todayIso liefert das lokale Datum", () => {
  assert.equal(todayIso(now), "2026-12-22");
});

test("formatDate", () => {
  assert.equal(formatDate("1990-03-07"), "7.3.1990");
  assert.equal(formatDate(null), "—");
  assert.equal(formatDate("2026-02-30"), "—");
});

test("Geburtstag heute und Jahreswechsel, nach Datum sortiert", () => {
  const events = getUpcomingEvents(
    [person({ id: 1, birth_date: "2000-01-01" }), person({ id: 2, birth_date: "1990-12-22" })],
    now,
  );
  assert.deepEqual(
    events.map((e) => [e.personId, e.days, e.extra]),
    [
      [2, 0, "wird 36"],
      [1, 10, "wird 27"],
    ],
  );
});

test("29. Februar fällt in Nicht-Schaltjahren auf den 1. März", () => {
  const [event] = getUpcomingEvents([person({ birth_date: "2000-02-29" })], now);
  assert.equal(todayIso(event.nextDate), "2027-03-01");
});

test("Singular beim ersten Jahrestag, ungültige Daten werden übersprungen", () => {
  const events = getUpcomingEvents([person({ known_since: "2025-12-24", birth_date: "kaputt" })], now);
  assert.deepEqual(events.map((e) => e.extra), ["1 Jahr bekannt"]);
});
