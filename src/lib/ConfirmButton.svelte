<script>
  // Löschen-Button mit Rückfrage: Der erste Klick fragt nach, erst der zweite löst aus.
  let { label = "Löschen", confirmLabel = "Wirklich löschen?", onConfirm = () => {} } = $props();

  let armed = $state(false);

  function onclick() {
    if (armed) onConfirm();
    armed = !armed;
  }
</script>

<button type="button" class:armed {onclick} onblur={() => (armed = false)}>
  {armed ? confirmLabel : label}
</button>

<style>
  button {
    padding: 0.5rem 0.9rem;
    border-radius: 6px;
    border: 1px solid #ef4444;
    background: #fee2e2;
    color: #b91c1c;
    cursor: pointer;
    font-size: 0.85rem;
  }
  .armed {
    background: #dc2626;
    color: white;
  }
</style>
