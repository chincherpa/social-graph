# Hauptperson (Center) — Design

**Datum:** 2026-07-03
**Status:** Approved — implementiert, mit Abweichungen (siehe Hinweis unten)

> **Hinweis (nach Implementierung):** Zwei Details wurden während der
> Implementierung geändert, weil die hier beschriebene Variante nachweislich
> nicht funktionierte (siehe Review-Historie in
> `.superpowers/sdd/task-3-report.md`):
> - Der goldene **Doppel-Rahmen** (`border-style: double`) kollidierte mit
>   dem gelben Selektions-Rahmen (Cytoscape kennt keine CSS-Spezifität —
>   die zuletzt definierte Regel gewinnt vollständig für gemeinsame
>   `border-*`-Properties). Stattdessen wird ein `overlay-color`/
>   `overlay-opacity`-Halo verwendet, der auf einem eigenen Style-Kanal
>   liegt und so wirklich gleichzeitig mit der Selektion sichtbar ist.
> - Die Zentrierung per `$effect` + `cy.center()` lief dem laufenden
>   `cose`-Layout (mit `animate: true`) davon und wurde von dessen
>   internen `fit()`-Aufrufen überschrieben. Stattdessen hängt die
>   Zentrierung jetzt an `layout.one("layoutstop", …)`, feuert also erst,
>   nachdem das Layout sich beruhigt hat.

## Ziel

Eine Person soll in der Detailansicht als "Hauptperson" markiert werden können.
Beim App-Start wird der Graph automatisch so zentriert, dass diese Person im
Zentrum der Ansicht liegt.

## Verhalten

- Genau **eine** Hauptperson gleichzeitig möglich. Setzen einer neuen hebt die
  Markierung der alten automatisch auf.
- Toggle: Klick auf den Button setzt/entfernt die Markierung. Es kann auch
  **keine** Hauptperson geben (initial: keine).
- Zentrierung passiert **nur beim App-Start** (Viewport pan/zoom auf den
  Knoten), nicht bei jedem Datenrefresh. Layout-Algorithmus (`cose`) bleibt
  unverändert — nur die Kamera fährt initial zur Hauptperson.
- Hauptperson ist im Graph **dauerhaft visuell markiert** (unabhängig von
  Auswahl/Selektion), z.B. goldener Doppel-Ring, getrennt vom
  Selektions-Rahmen (`#facc15`, siehe `Graph.svelte`).
- Löschen der Hauptperson: `is_center` verschwindet mit der Zeile, kein
  Cleanup nötig (keine FK-Referenz).

---

## 1. Datenbank — Migration `src-tauri/migrations/0010_center_person.sql`

```sql
ALTER TABLE people ADD COLUMN is_center INTEGER NOT NULL DEFAULT 0;
```

Kein partieller Unique-Index — "nur eine Hauptperson" wird per App-Logik in
einer einzigen Update-Query durchgesetzt (siehe unten), kein Trigger nötig.

## 2. Backend (Rust)

### `models.rs`

`Person` bekommt neues Feld `pub is_center: bool,`.
`PERSON_COLUMNS` in `commands.rs` um `is_center` erweitern.

### `commands.rs`

Neuer Command:

```rust
#[tauri::command]
pub async fn set_center_person(db: Db<'_>, id: Option<i64>) -> Result<(), String> {
    sqlx::query("UPDATE people SET is_center = CASE WHEN id = ? THEN 1 ELSE 0 END")
        .bind(id)
        .execute(db.inner())
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}
```

`id = None` → alle Personen bekommen `is_center = 0` (reines Entfernen, da
`id = NULL` in SQL nie wahr ist).

### `lib.rs`

`set_center_person` im `invoke_handler` registrieren.

## 3. Frontend (Svelte)

### `src/lib/api.js`

```js
export function setCenterPerson(id) {
  return invoke("set_center_person", { id });
}
```

### `src/lib/PersonModal.svelte`

- Neuer Button in `.header-actions`, vor "Bearbeiten":
  - Nicht Hauptperson: `☆ Als Hauptperson festlegen`
  - Ist Hauptperson: `★ Hauptperson` (aktiver Stil)
- Klick ruft `setCenterPerson(person.is_center ? null : person.id)` auf,
  danach `onChange()` (bestehendes Prop, triggert `refresh()` in `App.svelte`).

### `src/lib/Graph.svelte`

- `buildElements()`: Node-Data um `isCenter: p.is_center` erweitern.
- Neue Style-Regel (zusätzlich zu `node:selected`, nicht ersetzend):
  ```js
  {
    selector: "node[?isCenter]",
    style: {
      "border-width": 3,
      "border-color": "#eab308",
      "border-style": "double",
    },
  }
  ```
  (Selektions-Rahmen `#facc15` bleibt optisch unterscheidbar von
  Hauptperson-Rahmen `#eab308` + `double`-Stil; beide können gleichzeitig
  aktiv sein.)
- Neuer Prop `centerPersonId` (analog `selectedPersonId`).
- Neuer `$effect`, der **nur beim ersten Laden** (erster `cy`-Aufbau, nicht
  bei jedem `render()`) auf den Knoten mit `centerPersonId` zentriert, z.B.
  über ein `initialCenterDone`-Flag lokal in der Komponente:
  ```js
  let initialCenterDone = false;
  $effect(() => {
    if (!cy || initialCenterDone || centerPersonId == null) return;
    const node = cy.getElementById(String(centerPersonId));
    if (node.length) {
      cy.center(node);
      initialCenterDone = true;
    }
  });
  ```

### `src/App.svelte`

- `centerPersonId` ableiten: `$derived(people.find((p) => p.is_center)?.id ?? null)`.
- An `<Graph>` als Prop durchreichen.

## Testing / Verifikation

- Migration läuft sauber, bestehende Personen haben `is_center = 0`.
- Person A als Hauptperson markieren → goldener Ring erscheint, Button zeigt
  `★ Hauptperson`.
- Person B als Hauptperson markieren → Ring bei A verschwindet, erscheint bei B.
- Hauptperson-Status bei B per Toggle entfernen → kein Ring mehr, niemand
  Hauptperson.
- App neu starten mit gesetzter Hauptperson → Graph zentriert beim Start
  automatisch auf sie (Layout-Positionen selbst bleiben wie vom `cose`-Layout
  bestimmt).
- Hauptperson löschen → App startet danach ohne Auto-Zentrierung (kein Fehler).
