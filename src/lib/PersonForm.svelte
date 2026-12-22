<script>
  import { untrack } from "svelte";
  import { uploadPersonImage, deletePersonImage, placeholderFor } from "./api.js";
  import ConfirmButton from "./ConfirmButton.svelte";
  import ImageCropTool from "./ImageCropTool.svelte";

  let { person = null, onSave = () => {}, onDelete = () => {}, onChange = () => {}, onClose = () => {} } = $props();

  // Nur Startwerte: Das Formular wird pro Person neu erzeugt. Ein Refresh im Hintergrund
  // (z.B. nach einem Foto-Upload) darf ungespeicherte Eingaben nicht überschreiben.
  const initial = untrack(() => person);
  let firstName = $state(initial?.first_name ?? "");
  let lastName = $state(initial?.last_name ?? "");
  let nickname = $state(initial?.nickname ?? "");
  let birthDate = $state(initial?.birth_date ?? "");
  let knownSince = $state(initial?.known_since ?? "");
  let address = $state(initial?.address ?? "");
  let employer = $state(initial?.employer ?? "");
  let note = $state(initial?.note ?? "");
  let color = $state(initial?.color ?? "#3b82f6");
  let gender = $state(initial?.gender ?? null);

  let pendingFile = $state(null);
  let imageError = $state("");
  let fileInput = $state();

  const imageSrc = $derived(person?.image_data ?? placeholderFor(gender));

  function onFileChosen(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      imageError = "Datei ist größer als 25 MB";
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      imageError = "Nur JPG und PNG werden unterstützt";
      return;
    }

    imageError = "";
    pendingFile = file;
  }

  async function onCropConfirm(blob) {
    pendingFile = null;
    try {
      await uploadPersonImage(person.id, new Uint8Array(await blob.arrayBuffer()));
      await onChange();
    } catch (err) {
      imageError = String(err);
    }
  }

  function onCropCancel() {
    pendingFile = null;
  }

  function onCropError(message) {
    pendingFile = null;
    imageError = message;
  }

  async function onDeleteImage() {
    try {
      await deletePersonImage(person.id);
      await onChange();
    } catch (err) {
      imageError = String(err);
    }
  }

  const colors = ["#3b82f6", "#ef4444", "#22c55e", "#f59e0b", "#a855f7", "#ec4899", "#14b8a6"];

  let lastNameError = $state(false);

  function submit() {
    if (!lastName.trim()) {
      lastNameError = true;
      return;
    }
    lastNameError = false;
    onSave({
      id: person?.id,
      firstName: firstName.trim() || null,
      lastName: lastName.trim(),
      nickname: nickname.trim() || null,
      birthDate: birthDate || null,
      knownSince: knownSince || null,
      address: address.trim() || null,
      employer: employer.trim() || null,
      note: note.trim() || null,
      color,
      gender,
    });
  }
</script>

<div class="panel">
  <h3>{person ? "Person bearbeiten" : "Neue Person"}</h3>

  {#if person}
    <div class="image-section">
      <img src={imageSrc} alt={lastName} class="avatar" />
      <div class="image-actions">
        <input
          type="file"
          accept="image/jpeg,image/png"
          bind:this={fileInput}
          onchange={onFileChosen}
          style="display:none"
        />
        <button type="button" onclick={() => fileInput.click()}>Foto hochladen</button>
        {#if person.image_data}
          <button type="button" class="danger" onclick={onDeleteImage}>Foto entfernen</button>
        {/if}
      </div>
      {#if imageError}
        <span class="error-text">{imageError}</span>
      {/if}
    </div>
    {#if pendingFile}
      <ImageCropTool imageFile={pendingFile} oncropconfirm={onCropConfirm} oncropcancel={onCropCancel} oncroperror={onCropError} />
    {/if}
  {/if}

  <label>
    Vorname
    <input type="text" bind:value={firstName} placeholder="z.B. Hannah" />
  </label>

  <label>
    Nachname *
    <input
      type="text"
      bind:value={lastName}
      placeholder="z.B. Müller"
      class:error={lastNameError}
      oninput={() => (lastNameError = false)}
    />
    {#if lastNameError}
      <span class="error-text">Nachname ist erforderlich</span>
    {/if}
  </label>

  <label>
    Spitzname
    <input type="text" bind:value={nickname} placeholder="optional" />
  </label>

  <!-- kein <label>: ein Klick auf den Text würde sonst den ersten Button auslösen -->
  <div class="field" role="group" aria-label="Geschlecht">
    Geschlecht
    <div class="gender-toggle">
      <button
        type="button"
        class:active={gender === "m"}
        onclick={() => (gender = gender === "m" ? null : "m")}
      >
        ◻ männlich
      </button>
      <button
        type="button"
        class:active={gender === "w"}
        onclick={() => (gender = gender === "w" ? null : "w")}
      >
        ◯ weiblich
      </button>
    </div>
  </div>

  <label>
    Geburtsdatum
    <input type="date" bind:value={birthDate} />
  </label>

  <label>
    Kennengelernt am
    <input type="date" bind:value={knownSince} />
  </label>

  <label>
    Adresse
    <input type="text" bind:value={address} placeholder="optional" />
  </label>

  <label>
    Arbeitgeber
    <input type="text" bind:value={employer} placeholder="optional" />
  </label>

  <label>
    Notiz
    <textarea bind:value={note} placeholder="optional" rows="3"></textarea>
  </label>

  <div class="color-row">
    {#each colors as c}
      <button
        type="button"
        class="swatch"
        class:active={color === c}
        style="background:{c}"
        onclick={() => (color = c)}
        aria-label="Farbe wählen"
      ></button>
    {/each}
  </div>

  <div class="actions">
    <button class="primary" onclick={submit}>Speichern</button>
    {#if person}
      <ConfirmButton onConfirm={() => onDelete(person.id)} />
    {/if}
    <button onclick={onClose}>Abbrechen</button>
  </div>
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1rem;
    background: white;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }
  h3 {
    margin: 0;
    font-size: 1rem;
  }
  label,
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.85rem;
    color: #475569;
  }
  input,
  textarea {
    padding: 0.5rem;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-size: 0.9rem;
    font-family: inherit;
  }
  input.error {
    border-color: #ef4444;
  }
  .error-text {
    color: #ef4444;
    font-size: 0.75rem;
  }
  .image-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }
  .avatar {
    width: 96px;
    height: 96px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid #cbd5e1;
  }
  .image-actions {
    display: flex;
    gap: 0.5rem;
  }
  .gender-toggle {
    display: flex;
    gap: 0.4rem;
  }
  .gender-toggle button {
    flex: 1;
    padding: 0.4rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    cursor: pointer;
    font-size: 0.85rem;
  }
  .gender-toggle button.active {
    background: #3b82f6;
    color: white;
    border-color: #3b82f6;
  }
  .color-row {
    display: flex;
    gap: 0.4rem;
  }
  .swatch {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 2px solid transparent;
    cursor: pointer;
  }
  .swatch.active {
    border-color: #1f2937;
  }
  .actions {
    flex-wrap: wrap;
    display: flex;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }
  button {
    padding: 0.5rem 0.9rem;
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
  .danger {
    background: #fee2e2;
    color: #b91c1c;
    border-color: #fca5a5;
  }
</style>
