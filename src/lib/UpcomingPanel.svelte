<script>
  import { getUpcomingEvents, countdownLabel, formatDayMonth } from "./dates.js";

  let { people = [], onSelectPerson = () => {}, onClose = () => {} } = $props();

  const events = $derived(getUpcomingEvents(people));
</script>

<div class="panel">
  <div class="head">
    <h3>Termine</h3>
    <button class="close" onclick={onClose} aria-label="Schließen">×</button>
  </div>

  <ul class="event-list">
    {#each events as ev (ev.type + "-" + ev.personId)}
      <li>
        <button class="row" onclick={() => onSelectPerson(ev.personId)}>
          <span class="icon">{ev.icon}</span>
          <span class="body">
            <span class="who">{ev.name}</span>
            <span class="meta">
              {formatDayMonth(ev.nextDate)}
              {#if ev.extra}· {ev.extra}{/if}
            </span>
          </span>
          <span class="count" class:soon={ev.days <= 7}>{countdownLabel(ev.days)}</span>
        </button>
      </li>
    {/each}
    {#if events.length === 0}
      <li class="empty">Keine Termine — Geburts- oder Kennenlern-Datum bei Personen hinterlegen.</li>
    {/if}
  </ul>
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
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h3 {
    margin: 0;
    font-size: 1rem;
  }
  .close {
    border: none;
    background: transparent;
    color: #64748b;
    cursor: pointer;
    font-size: 1.2rem;
    line-height: 1;
    padding: 0 0.25rem;
  }
  .event-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .empty {
    color: #94a3b8;
    font-style: italic;
    font-size: 0.85rem;
    padding: 0.35rem 0.5rem;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    text-align: left;
    border: none;
    background: #f8fafc;
    border-radius: 6px;
    padding: 0.45rem 0.6rem;
    cursor: pointer;
    font: inherit;
  }
  .row:hover {
    background: #eef2f7;
  }
  .icon {
    font-size: 1.1rem;
    flex: 0 0 auto;
  }
  .body {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .who {
    font-weight: 600;
    color: #1e293b;
    font-size: 0.85rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    font-size: 0.75rem;
    color: #64748b;
  }
  .count {
    flex: 0 0 auto;
    font-size: 0.75rem;
    color: #475569;
    background: #e2e8f0;
    border-radius: 999px;
    padding: 0.15rem 0.5rem;
    white-space: nowrap;
  }
  .count.soon {
    background: #fde68a;
    color: #92400e;
  }
</style>
