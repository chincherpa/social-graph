# Hauptperson (Center) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user mark one person as "Hauptperson" (center) from the detail panel. On app start, the graph automatically pans/zooms to center that person. The marked person shows a permanent gold ring in the graph regardless of selection state.

**Architecture:**
- DB migration adds `is_center INTEGER NOT NULL DEFAULT 0` to `people`. A single `UPDATE ... CASE WHEN id = ? THEN 1 ELSE 0 END` query enforces "at most one center person" without needing a trigger or unique index.
- Backend: one new Tauri command `set_center_person(id: Option<i64>)`. `id = None` clears every row (toggle-off).
- Frontend: toggle button in `PersonModal.svelte` header, a new `node[?isCenter]` Cytoscape style rule in `Graph.svelte`, and a one-time (not on every re-render) viewport-centering `$effect` that fires the first time the center person's node appears in the graph.

**Tech Stack:** Tauri 2 (Rust backend + Svelte 5 frontend), SQLite via sqlx, Cytoscape.js.

## Global Constraints

- Exactly one center person at a time; setting a new one clears the old one automatically.
- Toggle is reversible — clicking again on the current center person removes center status entirely (no center person is a valid state).
- Auto-centering happens only once, on the graph's first load after app start — not on every data refresh, so it doesn't fight manual panning during the session.
- Layout algorithm (`cose`) is unchanged; only the camera/viewport moves.
- Visual marker (gold ring) is independent of and simultaneous with the existing yellow selection border (`#facc15`).
- Existing `PERSON_COLUMNS` const in `src-tauri/src/commands.rs:10` lists exact DB columns selected — `is_center` must be added there or `sqlx::FromRow` will panic at runtime on column-count mismatch.

---

## Task 1: Database Migration + Person Model + `set_center_person` Command

**Files:**
- Create: `src-tauri/migrations/0010_center_person.sql`
- Modify: `src-tauri/src/models.rs`
- Modify: `src-tauri/src/commands.rs`
- Modify: `src-tauri/src/lib.rs`

**Interfaces:**
- Produces (for Task 2 to consume):
  - `Person.is_center: bool` field, present in every `Person` returned by any existing command (`list_people`, `get_graph`, etc. — no code changes needed there since they all use `PERSON_COLUMNS`).
  - Tauri command `set_center_person(id: Option<i64>) -> Result<(), String>`.

- [ ] **Step 1: Create the migration**

Create `src-tauri/migrations/0010_center_person.sql`:

```sql
-- Hauptperson-Markierung: genau eine Person kann is_center = 1 haben,
-- durchgesetzt per App-Logik (siehe set_center_person), nicht per DB-Constraint.
ALTER TABLE people ADD COLUMN is_center INTEGER NOT NULL DEFAULT 0;
```

- [ ] **Step 2: Add `is_center` to the `Person` struct**

In `src-tauri/src/models.rs`, the current `Person` struct (lines 3-28) ends with:

```rust
    pub last_contact_type: Option<String>,
    pub last_contact_date: Option<String>,
    pub created_at: String,
    #[sqlx(skip)]
    pub image_data: Option<String>,
}
```

Change to:

```rust
    pub last_contact_type: Option<String>,
    pub last_contact_date: Option<String>,
    pub created_at: String,
    pub is_center: bool,
    #[sqlx(skip)]
    pub image_data: Option<String>,
}
```

(`is_center` is placed before the `#[sqlx(skip)]` field because `sqlx::FromRow` maps struct fields positionally against selected columns in order — `image_data` must stay last since it's skipped and defaults via `Option`'s `Default`.)

- [ ] **Step 3: Update `PERSON_COLUMNS`**

In `src-tauri/src/commands.rs`, line 10 currently is:

```rust
const PERSON_COLUMNS: &str = "id, first_name, last_name, nickname, birth_date, known_since, address, employer, note, color, gender, image_path, image_crop_x, image_crop_y, image_crop_radius, lat, lon, geocoded_at, last_contact_type, last_contact_date, created_at";
```

Change to:

```rust
const PERSON_COLUMNS: &str = "id, first_name, last_name, nickname, birth_date, known_since, address, employer, note, color, gender, image_path, image_crop_x, image_crop_y, image_crop_radius, lat, lon, geocoded_at, last_contact_type, last_contact_date, created_at, is_center";
```

(Column order here must match the struct field order from Step 2 — `is_center` goes last, right before the skipped `image_data`.)

- [ ] **Step 4: Add the `set_center_person` command**

In `src-tauri/src/commands.rs`, add this after `delete_person` (right before the `// ---------- Profilbilder ----------` comment, around line 100):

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

(When `id` is `None`, `id = ?` binds SQL `NULL`; `id = NULL` is never true in SQLite, so every row falls to the `ELSE 0` branch — this is the toggle-off path.)

- [ ] **Step 5: Register the command**

In `src-tauri/src/lib.rs`, the `use commands::{...}` block (lines 6-11) currently is:

```rust
use commands::{
    add_contact_event, add_family_member, add_person, add_relationship, delete_contact_event,
    delete_person, delete_person_image, delete_relationship, geocode_person, get_family, get_graph,
    list_contact_events, list_people, list_relationships, remove_family_member,
    swap_relationship_direction, update_person, update_relationship, upload_person_image,
};
```

Change to:

```rust
use commands::{
    add_contact_event, add_family_member, add_person, add_relationship, delete_contact_event,
    delete_person, delete_person_image, delete_relationship, geocode_person, get_family, get_graph,
    list_contact_events, list_people, list_relationships, remove_family_member,
    set_center_person, swap_relationship_direction, update_person, update_relationship,
    upload_person_image,
};
```

And the `.invoke_handler(tauri::generate_handler![...])` block (lines 26-46) currently is:

```rust
        .invoke_handler(tauri::generate_handler![
            list_people,
            add_person,
            update_person,
            delete_person,
            list_relationships,
            add_relationship,
            update_relationship,
            delete_relationship,
            swap_relationship_direction,
            get_graph,
            get_family,
            add_family_member,
            remove_family_member,
            upload_person_image,
            delete_person_image,
            geocode_person,
            list_contact_events,
            add_contact_event,
            delete_contact_event,
        ])
```

Add `set_center_person` before the closing `])`:

```rust
        .invoke_handler(tauri::generate_handler![
            list_people,
            add_person,
            update_person,
            delete_person,
            list_relationships,
            add_relationship,
            update_relationship,
            delete_relationship,
            swap_relationship_direction,
            get_graph,
            get_family,
            add_family_member,
            remove_family_member,
            upload_person_image,
            delete_person_image,
            geocode_person,
            list_contact_events,
            add_contact_event,
            delete_contact_event,
            set_center_person,
        ])
```

- [ ] **Step 6: Verify it compiles**

Run:
```bash
cd src-tauri && cargo check
```
Expected: no errors.

- [ ] **Step 7: Self-review**

Confirm:
- `PERSON_COLUMNS` lists exactly the same columns, in the same order, as the `Person` struct fields (excluding `image_data`), and `is_center` is the last real column before the skipped field in both places.
- The migration file is named `0010_...` (not `0009_...` — `0009_contact_events.sql` already exists in this repo).
- `set_center_person` is both imported in `lib.rs` and listed in `generate_handler!`.

- [ ] **Step 8: Manual smoke test**

Run `pnpm tauri dev`, open DevTools console, and run:

```javascript
await window.__TAURI__.core.invoke('set_center_person', { id: 1 });
const people = await window.__TAURI__.core.invoke('list_people');
console.log(people.find(p => p.id === 1).is_center); // true
console.log(people.filter(p => p.is_center).length); // 1

await window.__TAURI__.core.invoke('set_center_person', { id: 2 });
const people2 = await window.__TAURI__.core.invoke('list_people');
console.log(people2.filter(p => p.is_center).map(p => p.id)); // [2]

await window.__TAURI__.core.invoke('set_center_person', { id: null });
const people3 = await window.__TAURI__.core.invoke('list_people');
console.log(people3.filter(p => p.is_center).length); // 0
```

(Adjust ids `1`/`2` to two existing people's ids from your data.)

- [ ] **Step 9: Commit**

```bash
git add src-tauri/migrations/0010_center_person.sql src-tauri/src/models.rs src-tauri/src/commands.rs src-tauri/src/lib.rs
git commit -m "feat: add is_center column and set_center_person command"
```

---

## Task 2: Frontend API Wrapper + Toggle Button in PersonModal

**Files:**
- Modify: `src/lib/api.js`
- Modify: `src/lib/PersonModal.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: Tauri command `set_center_person` (Task 1), `person.is_center` field (Task 1, present on every `Person` from `get_graph`/`list_people`).
- Produces (for Task 3 to consume):
  - `setCenterPerson(id)` → `Promise<void>` in `src/lib/api.js` (`id` may be `null`).
  - `centerPersonId` derived value in `App.svelte`, passed to `<Graph>` as a prop.

- [ ] **Step 1: Add the API wrapper**

In `src/lib/api.js`, add after `getGraph` (end of file, currently lines 271-276):

```javascript
// ---------- Hauptperson ----------

export function setCenterPerson(id) {
  return invoke("set_center_person", { id });
}
```

- [ ] **Step 2: Add the toggle button to PersonModal**

In `src/lib/PersonModal.svelte`, add the import at the top of `<script>` (line 2 currently is `import { displayName, placeholderFor } from "./api.js";`):

```svelte
  import { displayName, placeholderFor, setCenterPerson } from "./api.js";
```

Add a handler function right after `handleSave` (currently lines 28-31):

```svelte
  async function toggleCenter() {
    await setCenterPerson(person.is_center ? null : person.id);
    await onChange();
  }
```

In the template, `.header-actions` (currently lines 54-57) is:

```svelte
          <div class="header-actions">
            <button class="edit-btn" onclick={() => (editing = true)}>✎ Bearbeiten</button>
            <button class="close" onclick={onClose} aria-label="Schließen">×</button>
          </div>
```

Change to:

```svelte
          <div class="header-actions">
            <button class="center-btn" class:active={person.is_center} onclick={toggleCenter}>
              {person.is_center ? "★ Hauptperson" : "☆ Als Hauptperson"}
            </button>
            <button class="edit-btn" onclick={() => (editing = true)}>✎ Bearbeiten</button>
            <button class="close" onclick={onClose} aria-label="Schließen">×</button>
          </div>
```

Add a style rule in the `<style>` block, after `.edit-btn` (currently lines 147-155):

```css
  .center-btn {
    padding: 0.4rem 0.7rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #64748b;
    cursor: pointer;
    font-size: 0.8rem;
  }
  .center-btn.active {
    border-color: #eab308;
    background: #fef9c3;
    color: #a16207;
  }
```

- [ ] **Step 3: Derive `centerPersonId` in App.svelte and pass it to Graph**

In `src/App.svelte`, the derived-values block (currently lines 26-28) is:

```javascript
  const peopleById = $derived(new Map(people.map((p) => [p.id, p])));
  const selectedPerson = $derived(people.find((p) => p.id === selectedPersonId) ?? null);
  const selectedEdge = $derived(relationships.find((r) => r.id === selectedEdgeId) ?? null);
```

Add after it:

```javascript
  const centerPersonId = $derived(people.find((p) => p.is_center)?.id ?? null);
```

The `<Graph>` usage (currently lines 193-202) is:

```svelte
        <Graph
          {people}
          {relationships}
          {selectedPersonId}
          {connectMode}
          onNodeClick={handleNodeClick}
          onEdgeClick={handleEdgeClick}
          onCanvasClick={closeAllPanels}
          onConnectTarget={handleConnectTarget}
        />
```

Add `{centerPersonId}` to the prop list:

```svelte
        <Graph
          {people}
          {relationships}
          {selectedPersonId}
          {centerPersonId}
          {connectMode}
          onNodeClick={handleNodeClick}
          onEdgeClick={handleEdgeClick}
          onCanvasClick={closeAllPanels}
          onConnectTarget={handleConnectTarget}
        />
```

(`Graph.svelte` doesn't accept this prop yet — that's Task 3. Svelte 5 silently ignores unknown props passed to a component, so this compiles fine as an intermediate state.)

- [ ] **Step 4: Verify it builds**

Run:
```bash
pnpm exec vite build --mode development
```
Expected: no Svelte compile errors.

- [ ] **Step 5: Manual test**

Run `pnpm tauri dev`. Click a person node to open its detail panel. Confirm:
- Button shows "☆ Als Hauptperson" initially.
- Clicking it changes the button to "★ Hauptperson" (highlighted style) and the change persists after closing and reopening the panel.
- Opening a different person and clicking their button switches the star to that person; reopening the first person now shows "☆ Als Hauptperson" again.
- Clicking "★ Hauptperson" again reverts to "☆ Als Hauptperson" (no one is center).

- [ ] **Step 6: Commit**

```bash
git add src/lib/api.js src/lib/PersonModal.svelte src/App.svelte
git commit -m "feat: add Hauptperson toggle button in person detail panel"
```

---

## Task 3: Graph Visual Marker + Initial Auto-Centering

> **Superseded by implementation:** Steps 3-4 below describe the originally
> planned `border-style: double` marker and `$effect`-based centering. Both
> were changed during implementation after task review found they didn't
> actually work: the border collided with `node:selected`'s border (last
> style rule wins outright in Cytoscape, no CSS specificity), and the
> `$effect`'s `cy.center()` call raced the animated `cose` layout's own
> internal `fit()` calls and lost. The shipped code instead uses an
> `overlay-color`/`overlay-opacity` marker and hooks centering to
> `layout.one("layoutstop", …)` inside `render()`, gated on
> `people.length > 0` so a throwaway pre-data render can't consume the
> one-shot attempt. See `.superpowers/sdd/task-3-report.md` for the full
> fix history, and `src/lib/Graph.svelte` for the actual code.

**Files:**
- Modify: `src/lib/Graph.svelte`

**Interfaces:**
- Consumes: `centerPersonId` prop (Task 2, `App.svelte`), `p.is_center` (Task 1, present on every person object).
- Produces: no new exports (leaf UI task) — center person gets a permanent gold ring, and the graph auto-pans to them once on first load.

- [ ] **Step 1: Accept the new prop**

In `src/lib/Graph.svelte`, the props line (currently line 7) is:

```javascript
  let { people = [], relationships = [], selectedPersonId = null, onNodeClick = () => {}, onEdgeClick = () => {}, onCanvasClick = () => {}, connectMode = false, onConnectTarget = () => {} } = $props();
```

Change to:

```javascript
  let { people = [], relationships = [], selectedPersonId = null, centerPersonId = null, onNodeClick = () => {}, onEdgeClick = () => {}, onCanvasClick = () => {}, connectMode = false, onConnectTarget = () => {} } = $props();
```

- [ ] **Step 2: Add `isCenter` to node data**

In `buildElements()` (currently lines 32-41), the `nodes` mapping is:

```javascript
    const nodes = people.map((p) => ({
      data: {
        id: String(p.id),
        label: displayName(p),
        color: p.color,
        shape: p.gender === "m" ? "rectangle" : p.gender === "w" ? "ellipse" : "round-rectangle",
        avatar: p.image_data || placeholderFor(p.gender),
      },
    }));
```

Change to:

```javascript
    const nodes = people.map((p) => ({
      data: {
        id: String(p.id),
        label: displayName(p),
        color: p.color,
        shape: p.gender === "m" ? "rectangle" : p.gender === "w" ? "ellipse" : "round-rectangle",
        avatar: p.image_data || placeholderFor(p.gender),
        isCenter: p.is_center,
      },
    }));
```

- [ ] **Step 3: Add the gold-ring style rule**

In the `style` array passed to `cytoscape(...)`, right after the `node:selected` rule (currently lines 89-98):

```javascript
        {
          selector: "node:selected",
          style: {
            "border-width": 4,
            "border-color": "#facc15",
            width: 69,
            height: 69,
            "z-index": 999,
          },
        },
```

Add a new rule directly after it:

```javascript
        {
          selector: "node[?isCenter]",
          style: {
            "border-width": 3,
            "border-color": "#eab308",
            "border-style": "double",
          },
        },
```

(This rule and `node:selected` can both apply to the same node at once — Cytoscape merges non-conflicting style properties from matching selectors, and since neither sets a conflicting `border-width`/`border-color` in a way that fully hides the other's intent, the selected state's yellow `#facc15` + larger size wins visually when both are active, while the double-border style still reads as "this is the marked center" once deselected.)

- [ ] **Step 4: Add one-time initial centering**

At the end of the `<script>` block, after the existing "Ausgewählte Person zentrieren" `$effect` (currently lines 169-176):

```javascript
  // Ausgewählte Person zentrieren
  $effect(() => {
    if (!cy || selectedPersonId == null) return;
    const node = cy.getElementById(String(selectedPersonId));
    if (node.length) {
      cy.animate({ center: { eles: node } }, { duration: 300 });
    }
  });
```

Add a new `$effect` right after it:

```javascript
  // Hauptperson beim ersten Laden zentrieren (einmalig, nicht bei jedem Refresh)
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

(`initialCenterDone` is a plain `let`, not `$state`, so mutating it doesn't retrigger this or any other effect — it's only ever read inside this same effect to short-circuit after the first successful centering. The effect re-runs on every data change because it reads `centerPersonId`/`cy` implicitly via the reactive `people` rebuild in `render()`, but the `initialCenterDone` guard makes every run after the first a no-op.)

- [ ] **Step 5: Manual test**

Run `pnpm tauri dev`. In the detail panel, mark a person (not currently centered in the viewport) as Hauptperson. Confirm:
- That person's node immediately shows a gold double-ring border in the graph (visible right away since `centerPersonId` updates via `onChange` → `refresh()` in `App.svelte`).
- Selecting a different node still shows the normal yellow selection ring on top of/alongside the node, and the gold ring remains on the Hauptperson's node.
- Fully reload the app (`pnpm tauri dev` restart, or refresh if running in a browser dev server): the graph's initial viewport is centered on the Hauptperson's node without needing to click it.
- Remove Hauptperson status (toggle off) and reload: app starts with the default `cose` layout fit, no forced centering, and no error in the console.

- [ ] **Step 6: Commit**

```bash
git add src/lib/Graph.svelte
git commit -m "feat: show Hauptperson ring in graph and auto-center on load"
```

---

## Out of Scope (per spec)

- Changing the graph layout algorithm (e.g. concentric rings around the center person) — viewport-only centering, per design decision.
- Automatic re-centering after the initial app-start centering (e.g. on every refresh or every time the center person changes mid-session).
- Enforcing "at most one center person" via a DB-level constraint (unique partial index/trigger) — enforced purely through the `set_center_person` query.

## Summary

3 tasks, each independently testable and committed:
1. DB schema (`is_center` column) + `Person` model + `set_center_person` command (Rust)
2. Frontend API wrapper + toggle button in `PersonModal` (Svelte)
3. Graph visual marker (gold ring) + one-time initial auto-centering (Svelte)
