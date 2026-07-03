import { displayName } from "./api.js";

// Parst ein 'YYYY-MM-DD'-Datum in {year, month, day}. Gibt null bei ungültig.
function parseDate(str) {
  if (!str || typeof str !== "string") return null;
  const m = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

// Nächstes Vorkommen von Monat/Tag ab heute (heute zählt als kommend).
// 29. Februar in Nicht-Schaltjahren fällt implizit auf den 1. März.
function nextOccurrence(month, day, today) {
  const y = today.getFullYear();
  let next = new Date(y, month - 1, day);
  next.setHours(0, 0, 0, 0);
  if (next < today) next = new Date(y + 1, month - 1, day);
  return next;
}

function daysUntil(date, today) {
  return Math.round((date - today) / 86_400_000);
}

// Countdown-Text: "heute", "morgen" oder "in N Tagen".
export function countdownLabel(days) {
  if (days <= 0) return "heute";
  if (days === 1) return "morgen";
  return `in ${days} Tagen`;
}

// Jahr, das die Person am nächsten Vorkommen erreicht bzw. Jubiläums-Jahre.
function yearsAt(originYear, occurrence) {
  return occurrence.getFullYear() - originYear;
}

// Sammelt anstehende Geburtstage und "Kennengelernt"-Jahrestage aus dem
// people-Array. Reine Funktion, aufsteigend nach nächstem Datum sortiert.
// Personen ohne/mit ungültigem Datum werden übersprungen (kein Fehler).
export function getUpcomingEvents(people, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const events = [];
  for (const person of people) {
    const birth = parseDate(person.birth_date);
    if (birth) {
      const next = nextOccurrence(birth.month, birth.day, today);
      const age = yearsAt(birth.year, next);
      events.push({
        personId: person.id,
        name: displayName(person),
        type: "Geburtstag",
        icon: "🎂",
        nextDate: next,
        days: daysUntil(next, today),
        extra: age > 0 ? `wird ${age}` : null,
      });
    }

    const met = parseDate(person.known_since);
    if (met) {
      const next = nextOccurrence(met.month, met.day, today);
      const years = yearsAt(met.year, next);
      events.push({
        personId: person.id,
        name: displayName(person),
        type: "Kennengelernt",
        icon: "🤝",
        nextDate: next,
        days: daysUntil(next, today),
        extra: years > 0 ? `${years} Jahre bekannt` : null,
      });
    }
  }

  events.sort((a, b) => a.nextDate - b.nextDate);
  return events;
}

// TT.MM. für die Zeilenanzeige.
export function formatDayMonth(date) {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${d}.${m}.`;
}
