import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveSiblingIds, directionalKinds, reciprocalKind, relationshipKinds } from "../src/lib/api.js";

test("jede gerichtete Art ist auswählbar und hat für jedes Geschlecht ein Gegenstück", () => {
  for (const kind of directionalKinds) {
    assert.ok(relationshipKinds.includes(kind), kind);
    for (const gender of ["m", "w", null]) assert.ok(reciprocalKind(kind, gender), `${kind}/${gender}`);
  }
});

test("alle Rollen aus dem Familien-Panel sind als Beziehungsart auswählbar", () => {
  for (const kind of ["Ehepartner", "Kind", "Mutter", "Vater", "Geschwister", "Sonstige", "Elternteil"]) {
    assert.ok(relationshipKinds.includes(kind), kind);
  }
});

test("reciprocalKind richtet sich nach dem Geschlecht des Gegenübers", () => {
  assert.equal(reciprocalKind("Tochter", "w"), "Mutter");
  assert.equal(reciprocalKind("Kind", "m"), "Vater");
  assert.equal(reciprocalKind("Ehefrau", "w"), "Ehefrau");
  assert.equal(reciprocalKind("Ehefrau", null), "Ehepartner");
  assert.equal(reciprocalKind("kennt", "m"), "kennt");
});

test("Geschwister werden auch über 'Kind'- und 'Elternteil'-Kanten abgeleitet", () => {
  const relationships = [
    { from_id: 1, to_id: 9, kind: "Kind" },
    { from_id: 2, to_id: 9, kind: "Tochter" },
    { from_id: 9, to_id: 3, kind: "Elternteil" },
    { from_id: 4, to_id: 9, kind: "Kollege" },
  ];
  assert.deepEqual([...deriveSiblingIds(1, relationships)].sort(), [2, 3]);
});
