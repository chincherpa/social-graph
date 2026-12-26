<script>
  import { onMount } from "svelte";
  import * as api from "./api.js";
  import { displayName } from "./api.js";

  let { person, people = [], onChange = () => {} } = $props();

  let family = $state([]);
  let relationType = $state("Ehepartner");
  let nameInput = $state("");
  let error = $state("");

  const relationTypes = ["Ehepartner", "Kind", "Mutter", "Vater", "Geschwister", "Sonstige"];

  const others = $derived(people.filter((p) => p.id !== person.id));

  async function run(action) {
    try {
      error = "";
      await action();
    } catch (e) {
      error = String(e);
    }
  }

  async function loadFamily() {
    family = await api.getFamily(person.id);
  }

  // Die Komponente wird pro Person neu erzeugt, einmal laden genügt daher.
  onMount(() => run(loadFamily));

  const fullName = (p) => [p.first_name, p.last_name].filter(Boolean).join(" ");

  // Sucht nach Anzeige- oder vollem Namen, ersatzweise nach dem Nachnamen.
  // Bei mehreren Treffern lieber abbrechen, als still die falsche Person zu verknüpfen.
  function findExistingByName(name) {
    const wanted = name.toLowerCase();
    const exact = others.filter((p) => [displayName(p), fullName(p)].some((n) => n.toLowerCase() === wanted));
    const found = exact.length ? exact : others.filter((p) => p.last_name.toLowerCase() === wanted);
    if (found.length > 1) throw `Mehrere Personen passen zu „${name}“ – bitte den vollen Namen eingeben`;
    return found[0] ?? null;
  }

  async function addMember() {
    const name = nameInput.trim();
    if (!name) return;
    await run(async () => {
      const existing = findExistingByName(name);
      await api.addFamilyMember({
        personId: person.id,
        familyId: existing?.id ?? null,
        newFamilyLastName: existing ? null : name,
        relationType,
      });
      nameInput = "";
      await loadFamily();
      await onChange();
    });
  }

  async function removeMember(familyId) {
    await run(async () => {
      await api.removeFamilyMember(person.id, familyId);
      await loadFamily();
      await onChange();
    });
  }
</script>

<div class="panel">
  <h3>Familie</h3>
  <p class="hint">{displayName(person)} ist …</p>

  {#if error}
    <button type="button" class="error" onclick={() => (error = "")}>{error}</button>
  {/if}

  <ul class="family-list">
    {#each family as fm (fm.id)}
      <li>
        <span class="rel">{fm.relation_type} von</span>
        <span class="who">{fm.family_nickname || [fm.family_first_name, fm.family_last_name].filter(Boolean).join(" ")}</span>
        <button class="remove" onclick={() => removeMember(fm.family_id)} aria-label="Entfernen">×</button>
      </li>
    {/each}
    {#if family.length === 0}
      <li class="empty">Keine Familienmitglieder</li>
    {/if}
  </ul>

  <div class="add-row">
    <select bind:value={relationType}>
      {#each relationTypes as r}
        <option value={r}>{r}</option>
      {/each}
    </select>
    <span class="von">von</span>
    <input
      type="text"
      list="family-candidates"
      bind:value={nameInput}
      placeholder="Name eingeben…"
      onkeydown={(e) => e.key === "Enter" && addMember()}
    />
    <datalist id="family-candidates">
      {#each others as p (p.id)}
        <option value={displayName(p)}></option>
      {/each}
    </datalist>
    <button class="primary" onclick={addMember} aria-label="Familienmitglied hinzufügen">+</button>
  </div>
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    padding: 1rem;
    background: white;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }
  h3 {
    margin: 0;
    font-size: 1rem;
  }
  .hint {
    margin: 0;
    font-size: 0.85rem;
    color: #64748b;
  }
  .von {
    align-self: center;
    font-size: 0.85rem;
    color: #475569;
  }
  .family-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .family-list li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
    padding: 0.35rem 0.5rem;
    background: #f8fafc;
    border-radius: 6px;
  }
  .family-list li.empty {
    color: #94a3b8;
    font-style: italic;
  }
  .rel {
    font-weight: 600;
    color: #475569;
  }
  .who {
    flex: 1;
  }
  .remove {
    border: none;
    background: transparent;
    color: #b91c1c;
    cursor: pointer;
    font-size: 1rem;
    line-height: 1;
    padding: 0 0.25rem;
  }
  .add-row {
    display: flex;
    gap: 0.4rem;
  }
  .add-row select {
    flex: 0 0 auto;
  }
  .add-row input {
    flex: 1;
    min-width: 0;
  }
  select,
  input {
    padding: 0.45rem;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-size: 0.85rem;
    font-family: inherit;
  }
  button {
    padding: 0.45rem 0.7rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f1f5f9;
    cursor: pointer;
    font-size: 0.85rem;
  }
  .primary {
    background: #3b82f6;
    color: white;
    border-color: #3b82f6;
  }
  .error {
    background: #fee2e2;
    color: #b91c1c;
    padding: 0.4rem 0.6rem;
    border-radius: 6px;
    font-size: 0.8rem;
    cursor: pointer;
  }
</style>
