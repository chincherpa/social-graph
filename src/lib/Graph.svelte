<script>
  import { onMount, onDestroy } from "svelte";
  import cytoscape from "cytoscape";
  import { displayName, placeholderFor, reciprocalKind } from "./api.js";

  // Props (Svelte 5 runes)
  let { people = [], relationships = [], selectedPersonId = null, centerPersonId = null, onNodeClick = () => {}, onEdgeClick = () => {}, onCanvasClick = () => {}, connectMode = false, onConnectTarget = () => {} } = $props();

  let container;
  let cy;
  let pendingSource = null; // erste Person beim Verbinden-Modus
  let initialCenterDone = false; // Hauptperson wird nur beim allerersten Layout-Settle zentriert

  // kinds, bei denen from_id -> to_id eine Richtung bedeutet
  // (z.B. "Tochter": from_id ist die Tochter von to_id). Muss zu EdgeForm.svelte passen.
  const directionalKinds = new Set([
    "Bruder",
    "Ehefrau",
    "Ehemann",
    "Enkel",
    "Enkelin",
    "Ex-Ehefrau",
    "Ex-Ehemann",
    "Oma",
    "Onkel",
    "Opa",
    "Schwester",
    "Sohn",
    "Tante",
    "Tochter",
  ]);

  function buildElements() {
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
    const edges = relationships.map((r) => ({
      data: {
        id: "e" + r.id,
        source: String(r.from_id),
        target: String(r.to_id),
        kind: r.kind,
        label: r.kind,
        arrowSide: "target",
        strength: r.strength,
        relId: r.id,
        directed: directionalKinds.has(r.kind) ? "yes" : "no",
      },
    }));
    return [...nodes, ...edges];
  }

  function render() {
    if (!cy) return;
    cy.elements().remove();
    cy.add(buildElements());
    const layout = cy.layout({ name: "cose", animate: true, padding: 40 });
    layout.one("layoutstop", () => {
      if (initialCenterDone || people.length === 0) return;
      initialCenterDone = true;
      if (centerPersonId == null) return;
      const node = cy.getElementById(String(centerPersonId));
      if (node.length) cy.center(node);
    });
    layout.run();
  }

  onMount(() => {
    cy = cytoscape({
      container,
      elements: buildElements(),
      style: [
        {
          selector: "node",
          style: {
            shape: "data(shape)",
            "background-color": "data(color)",
            "background-image": "data(avatar)",
            "background-fit": "cover",
            "background-clip": "node",
            label: "data(label)",
            color: "#1f2937",
            "font-size": 13,
            "text-valign": "bottom",
            "text-margin-y": 6,
            width: 46,
            height: 46,
            "border-width": 2,
            "border-color": "#ffffff",
          },
        },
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
        {
          selector: "node[?isCenter]",
          style: {
            "overlay-color": "#eab308",
            "overlay-opacity": 0.35,
            "overlay-padding": 6,
          },
        },
        {
          selector: "edge",
          style: {
            width: "data(strength)",
            "line-color": "#94a3b8",
            "curve-style": "bezier",
            label: "data(label)",
            "font-size": 10,
            color: "#64748b",
            "text-background-color": "#ffffff",
            "text-background-opacity": 0.85,
            "text-background-padding": 2,
          },
        },
        {
          selector: "edge[arrowSide = 'target']",
          style: {
            "target-arrow-shape": "triangle",
            "target-arrow-color": "#94a3b8",
            "arrow-scale": 0.9,
          },
        },
        {
          selector: "edge[arrowSide = 'source']",
          style: {
            "source-arrow-shape": "triangle",
            "source-arrow-color": "#94a3b8",
            "arrow-scale": 0.9,
          },
        },
        {
          selector: "edge:selected",
          style: {
            "line-color": "#facc15",
            width: 5,
          },
        },
      ],
      layout: { name: "cose", animate: true, padding: 40 },
      minZoom: 0.3,
      maxZoom: 3,
    });

    cy.on("tap", "node", (evt) => {
      const id = Number(evt.target.id());
      if (connectMode) {
        onConnectTarget(id);
      } else {
        onNodeClick(id);
      }
    });

    cy.on("tap", "edge", (evt) => {
      onEdgeClick(Number(evt.target.data("relId")));
    });

    cy.on("tap", (evt) => {
      if (evt.target === cy) onCanvasClick();
    });
  });

  onDestroy(() => {
    cy?.destroy();
  });

  // Re-render, wenn sich die Daten von außen ändern
  $effect(() => {
    render();
  });

  // Ausgewählte Person zentrieren
  $effect(() => {
    if (!cy || selectedPersonId == null) return;
    const node = cy.getElementById(String(selectedPersonId));
    if (node.length) {
      cy.animate({ center: { eles: node } }, { duration: 300 });
    }
  });

  // Edge-Beschriftung + Pfeilrichtung aus Sicht der selektierten Person aktualisieren
  // (z.B. "Tochter" Richtung B, aber wenn B selektiert ist: "Mutter", Pfeil zeigt
  // dann weg von B statt auf B).
  $effect(() => {
    const sid = selectedPersonId == null ? null : String(selectedPersonId);
    const viewerGender = people.find((p) => p.id === selectedPersonId)?.gender;
    if (!cy) return;
    cy.edges().forEach((edge) => {
      const kind = edge.data("kind");
      if (!directionalKinds.has(kind)) {
        edge.data("label", kind);
        edge.data("arrowSide", "target");
        return;
      }
      const sourceId = edge.data("source");
      const targetId = edge.data("target");
      if (sid !== sourceId && sid !== targetId) {
        edge.data("label", kind);
        edge.data("arrowSide", "target");
      } else if (sid === sourceId || sid == null) {
        edge.data("label", kind);
        edge.data("arrowSide", "target");
      } else {
        edge.data("label", reciprocalKind(kind, viewerGender));
        edge.data("arrowSide", "source");
      }
    });
  });
</script>

<div class="graph-wrap" bind:this={container}></div>

<style>
  .graph-wrap {
    width: 100%;
    height: 100%;
    background: #f8fafc;
    border-radius: 8px;
  }
</style>
