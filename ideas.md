DONE profile pics
- placeholder in 'images'

zuletzt kontaktiert
- Pills:
  - in person
  - via messenger
  - call
  - email

  Pille wählen, Datum picker poppt auf

Dots auf Weltkarte

DONE selektierte person im Graph image 150%

"Zuletzt kontaktiert" Verlauf

Verbindungen umkehren
- Mutter, Vater / Tochter, Sohn
- Opa, Oma / Enkel, Enkelin
- Onkel, Tante / Neffe, Nichte
usw.

Mehr Verbindungstypen

Neue Features, sortiert nach Nutzen/Aufwand
1. Kontakt-Reminder / "Wen vernachlässige ich?" — größter Hebel. Daten schon da (last_contact_date). Panel: Personen sortiert nach Tagen seit Kontakt, Schwellwert pro Person ("alle 30 Tage melden"). Knoten im Graph nach Kontakt-Frische einfärben (frisch = satt, lange her = ausgegraut/rot). Macht aus Datengrab ein aktives Werkzeug.

2. Termine-Panel (Geburtstage + Jahrestage) — Plan existiert schon in Termine_panel.md, nie umgesetzt. dates.js + UpcomingPanel.svelte fehlen. Rein client-seitig, birth_date/known_since schon geladen. Kleinster Aufwand, sofort Mehrwert. Später: Tauri-Notifications.

3. Suche + Filter — existiert null. Ab ~30 Personen wird Graph unbenutzbar ohne. Suchfeld (Name/Spitzname/Arbeitgeber), Treffer im Graph highlighten + zentrieren. Filter nach Beziehungsart / Stärke.

4. Tags/Gruppen — steht schon in README als Idee. "Familie", "Arbeit", "Verein". Neue Tabelle tags + person_tags, Filter im Graph, Farbe pro Gruppe. Fundament für Filter (#3).

5. Export/Backup — DB liegt versteckt in %APPDATA%. Ein Crash = alles weg. JSON-Export/Import (inkl. Bilder als base64), Graph als PNG (cy.png() — eine Zeile).

6. Familienbaum-Ansicht — family_members-Daten da, aber Force-Layout zeigt keine Generationen. Dritte Ansicht neben Graph/Karte: hierarchisches Layout (cytoscape-dagre) nur mit Familienkanten.

7. Graph-Analyse — "Wer verbindet meine Cluster?" (Brücken-Personen), kürzester Pfad zwischen zwei Personen, Cluster-Erkennung. README nennt das schon. Nett, aber erst ab größerem Graph sinnvoll.

8. Kleinkram mit Wirkung: Batch-Geocoding-Button (alle ungeocodeten Adressen, 1/s Rate-Limit beachten), CSV/vCard-Import, Undo nach Löschen (Cascade löscht heute Beziehungen + Events unwiderruflich, ohne Nachfrage-Dialog wäre das Pflicht).

bereits beim anlegen einer neuen person soll die Verbindung zu anderen Personen festgelegt werden können.
also im anlegen-fenster:
"Name der neuen Person" ist "dropdown-menü mit Verbindungstyp (Vater, Mutter, usw.)" von "Dropdown-menü mit allen anderen bereits erstellten Personen (Center-Person ist preselected)"