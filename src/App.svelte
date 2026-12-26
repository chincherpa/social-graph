<script>
  import { onMount } from "svelte";
  import Graph from "./lib/Graph.svelte";
  import MapView from "./lib/MapView.svelte";
  import PersonForm from "./lib/PersonForm.svelte";
  import PersonModal from "./lib/PersonModal.svelte";
  import EdgeForm from "./lib/EdgeForm.svelte";
  import UpcomingPanel from "./lib/UpcomingPanel.svelte";
  import * as api from "./lib/api.js";

  let people = $state([]);
  let relationships = $state([]);

  let selectedPersonId = $state(null); // für Edit-Panel
  let selectedEdgeId = $state(null);
  let showNewPersonForm = $state(false);
  let showUpcoming = $state(false);

  let view = $state("graph"); // "graph" | "map"

  let connectMode = $state(false);
  let connectSource = $state(null); // id der ersten gewählten Person beim Verbinden

  let error = $state("");

  const peopleById = $derived(new Map(people.map((p) => [p.id, p])));
  const selectedPerson = $derived(people.find((p) => p.id === selectedPersonId) ?? null);
  const selectedEdge = $derived(relationships.find((r) => r.id === selectedEdgeId) ?? null);
  const centerPersonId = $derived(people.find((p) => p.is_center)?.id ?? null);

  // Führt eine Backend-Aktion aus und zeigt Fehler zentral an.
  // Gibt zurück, ob sie erfolgreich war (damit Formulare bei Fehlern offen bleiben).
  async function run(action) {
    try {
      error = "";
      await action();
      return true;
    } catch (e) {
      error = String(e);
      return false;
    }
  }

  async function loadGraph() {
    const graph = await api.getGraph();
    people = graph.people;
    relationships = graph.relationships;
  }

  const refresh = () => run(loadGraph);

  onMount(refresh);

  // ---------- Personen ----------

  function handleNodeClick(id) {
    selectedEdgeId = null;
    showNewPersonForm = false;
    showUpcoming = false;
    selectedPersonId = id;
  }

  function openNewPerson() {
    selectedPersonId = null;
    selectedEdgeId = null;
    showUpcoming = false;
    showNewPersonForm = true;
  }

  function toggleUpcoming() {
    showUpcoming = !showUpcoming;
    selectedPersonId = null;
    selectedEdgeId = null;
    showNewPersonForm = false;
  }

  function savePerson(payload) {
    return run(async () => {
      if (payload.id) {
        await api.updatePerson(payload);
      } else {
        await api.addPerson(payload);
      }
      showNewPersonForm = false;
      await loadGraph();
    });
  }

  function deletePerson(id) {
    return run(async () => {
      await api.deletePerson(id);
      selectedPersonId = null;
      await loadGraph();
    });
  }

  function setCenterPerson(id) {
    return run(async () => {
      await api.setCenterPerson(id);
      await loadGraph();
    });
  }

  // ---------- Beziehungen ----------

  function handleEdgeClick(relId) {
    selectedPersonId = null;
    showNewPersonForm = false;
    showUpcoming = false;
    selectedEdgeId = relId;
  }

  function toggleConnectMode() {
    connectMode = !connectMode;
    connectSource = null;
    selectedPersonId = null;
    selectedEdgeId = null;
    showNewPersonForm = false;
    showUpcoming = false;
  }

  async function handleConnectTarget(id) {
    if (connectSource === null) {
      connectSource = id;
      return;
    }
    if (connectSource === id) {
      connectSource = null;
      return;
    }
    const personA = connectSource;
    connectSource = null;
    await run(async () => {
      const rel = await api.addRelationship({
        personA,
        personB: id,
        kind: "kennt",
        strength: 3,
        note: null,
      });
      connectMode = false;
      await loadGraph();
      handleEdgeClick(rel.id);
    });
  }

  function saveRelationship(payload) {
    return run(async () => {
      await api.updateRelationship(payload);
      selectedEdgeId = null;
      await loadGraph();
    });
  }

  function swapRelationship(id) {
    return run(async () => {
      await api.swapRelationshipDirection(id);
      await loadGraph();
    });
  }

  function deleteRelationship(id) {
    return run(async () => {
      await api.deleteRelationship(id);
      selectedEdgeId = null;
      await loadGraph();
    });
  }

  function closeAllPanels() {
    selectedPersonId = null;
    selectedEdgeId = null;
    showNewPersonForm = false;
    showUpcoming = false;
  }
</script>

<main>
  <header>
    <h1>Soziale Beziehungen</h1>
    <div class="toolbar">
      <button class:active={view === "graph"} onclick={() => (view = "graph")}>Graph</button>
      <button class:active={view === "map"} onclick={() => (view = "map")}>Karte</button>
      <button onclick={openNewPerson}>+ Person</button>
      <button class:active={showUpcoming} onclick={toggleUpcoming}>Termine</button>
      <button class:active={connectMode} onclick={toggleConnectMode}>
        {connectMode ? (connectSource !== null ? "Zweite Person wählen…" : "Erste Person wählen…") : "Verbinden"}
      </button>
    </div>
  </header>

  {#if error}
    <button type="button" class="error" onclick={() => (error = "")}>{error} (klicken zum Schließen)</button>
  {/if}

  <div class="layout">
    <div class="canvas">
      {#if view === "graph"}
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
      {:else}
        <MapView {people} onPersonClick={handleNodeClick} onGeocoded={refresh} />
      {/if}
    </div>

    {#if showNewPersonForm || selectedEdge || showUpcoming}
      <div class="sidebar">
        {#if showNewPersonForm}
          <PersonForm onSave={savePerson} onClose={() => (showNewPersonForm = false)} />
        {:else if showUpcoming}
          <UpcomingPanel
            {people}
            onSelectPerson={handleNodeClick}
            onClose={() => (showUpcoming = false)}
          />
        {:else if selectedEdge}
          {#key selectedEdge.id}
            <EdgeForm
              relationship={selectedEdge}
              {peopleById}
              onSave={saveRelationship}
              onDelete={deleteRelationship}
              onSwap={swapRelationship}
              onClose={() => (selectedEdgeId = null)}
            />
          {/key}
        {/if}
      </div>
    {/if}
  </div>

  {#if selectedPerson}
    {#key selectedPerson.id}
      <PersonModal
        person={selectedPerson}
        {people}
        {relationships}
        {peopleById}
        onSave={savePerson}
        onDelete={deletePerson}
        onClose={() => (selectedPersonId = null)}
        onChange={refresh}
        onSetCenter={setCenterPerson}
        onSelectPerson={handleNodeClick}
        onSelectEdge={handleEdgeClick}
      />
    {/key}
  {/if}
</main>

<style>
  :global(body) {
    margin: 0;
    font-family: -apple-system, "Segoe UI", Roboto, sans-serif;
    background: #f1f5f9;
  }
  main {
    display: flex;
    flex-direction: column;
    height: 100vh;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1.25rem;
    background: white;
    border-bottom: 1px solid #e2e8f0;
  }
  h1 {
    font-size: 1.1rem;
    margin: 0;
    color: #1e293b;
  }
  .toolbar {
    display: flex;
    gap: 0.5rem;
  }
  .toolbar button {
    padding: 0.5rem 0.9rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    cursor: pointer;
    font-size: 0.85rem;
  }
  .toolbar button.active {
    background: #facc15;
    border-color: #eab308;
  }
  .layout {
    flex: 1;
    display: flex;
    gap: 1rem;
    padding: 1rem;
    overflow: hidden;
  }
  .canvas {
    flex: 1;
    min-width: 0;
  }
  .sidebar {
    width: 280px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    overflow-y: auto;
  }
  .error {
    /* über dem Personen-Modal (100), sonst wären Fehler dort unsichtbar */
    position: fixed;
    inset: 0 0 auto;
    z-index: 200;
    border: none;
    font-family: inherit;
    text-align: left;
    background: #fee2e2;
    color: #b91c1c;
    padding: 0.5rem 1.25rem;
    font-size: 0.85rem;
    cursor: pointer;
  }
</style>
