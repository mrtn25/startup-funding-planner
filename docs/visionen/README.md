# Visionen

Ideen, die noch nicht gebaut sind. Jede liegt hier als eigenes Dokument,
damit sie nicht im Chatverlauf verschwindet und man sie später lesen
kann, ohne den Gesprächszusammenhang zu kennen.

Ein Dokument hier ist kein Auftrag und kein Plan. Es hält fest, **was
die Idee vermitteln soll**, welche Mechanik das trägt und was noch offen
ist. Wenn etwas gebaut wird, wandert das Dokument in die Beschreibung
des Gebauten oder wird gelöscht.

## Offen

| Idee | Worum es geht |
| --- | --- |
| [Die Lücken im Regal](./luecken.md) | Wo backable nichts hat: Validierung, erste Version, erste Nutzer. Mit Skizzen für drei Werkzeuge und einer Quelle, die in Ready to Raise fehlt. |
| [Burggräben](./moats.md) | Welche der sieben Mächte eine Firma wirklich hat und welche sie nur behauptet. Die am häufigsten falsch beantwortete Folie in jedem Deck. |
| [Rennspiel](./rennspiel.md) | Formel-1-Rennen aus der Draufsicht. Vermittelt Wettbewerb, die Spannung zwischen Tempo und Technik, und die Frage nach dem Burggraben. |
| [Bewertungs-Tool](./bewertungs-tool.md) | Woran man erkennt, ob ein Angebot oder eine Bewertung hoch oder niedrig ist — und warum Frühphasenbewertungen verhandelt und nicht gerechnet werden. |

Wenn nur eines davon gebaut wird: **Validierung**, aus den Gründen am
Ende von [Die Lücken im Regal](./luecken.md).

## Angefangen und liegengeblieben

Zwei Werkzeuge liegen als Zweige im Repository, sind aber nicht auf
`main` und damit nicht live:

- `feat/german-dilution-convertible-calculator` — Wandeldarlehen nach
  deutschem Recht, mit Discount und Cap.
- `feat/hiring-cashflow-planner` — was die nächste Einstellung mit dem
  Kontostand macht.

Beide brauchen beim Zusammenführen je einen Eintrag in `lib/tools.ts`
und eine Zeichnung in `components/ToolArt.tsx`, sonst fehlen sie im
Kartenregal auf der Startseite.

## Gebaut

Was aus dieser Liste schon existiert, steht nicht mehr hier, sondern
im Code: das Gründungsspiel unter `/simulator`
(`lib/simulator.ts`, `lib/simulator-scenes.ts`) und die acht Werkzeuge
(`lib/tools.ts`).
