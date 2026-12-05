# Rennspiel

Ein zweites Spiel neben dem Gründungssimulator. Formel-1-Rennen aus der
Draufsicht, in der Art von Mario Kart: ein kleiner Wagen, eine Strecke
von oben, Gegner, die gleichzeitig fahren.

Das Rennen ist die Form. Der Inhalt ist etwas anderes.

## Was es vermitteln soll

Drei Dinge, und sie hängen zusammen.

### 1. Wettbewerb ist kein Ziel, sondern ein Zustand

Peter Thiel in *Zero to One*: Wettbewerb ist etwas, das man vermeiden
sollte, nicht etwas, das man gewinnt. Wer auf derselben Strecke
dieselbe Linie fährt wie zehn andere, kämpft um Zehntel. Wer eine
Strecke findet, auf der er allein ist, muss nicht kämpfen.

Dazu die zweite Brille, *Blue Ocean / Red Ocean*: der rote Ozean ist
der Markt, in dem alle um dieselben Kunden mit denselben Mitteln
ringen; der blaue ist der, den man selbst aufmacht.

Im Rennspiel heißt das: Es darf nicht nur eine Strecke geben, und die
schnellste Runde darf nicht die einzige Art zu gewinnen sein. Wer
abbiegt, wo niemand abbiegt, muss dafür belohnt werden können — und
manchmal landet er im Kies.

### 2. Die Spannung zwischen Tempo und Technik

Der eigentliche Kern. Drei Teile:

**a) Der Garagen-Trugschluss.** Man kann unendlich lange am Wagen
schrauben, um ihn besser zu machen. Jede Stunde in der Garage fühlt
sich produktiv an. Nur fährt man in dieser Stunde nicht, und man
erfährt nicht, ob das, was man verbessert, überhaupt das ist, was
auf der Strecke bremst. Das ist dasselbe wie monatelang zu bauen,
ohne mit Kunden zu reden.

**b) Die Konkurrenz ist besser ausgestattet.** Die anderen Wagen haben
mehr Geld, teilweise bessere Technik, teilweise bessere Mechaniker.
Das ist der Normalfall, nicht die Ausnahme. Wer auf derselben Achse
gewinnen will, auf der der Gegner stärker ist, verliert. Man muss
kreativ werden: andere Linie, anderer Reifen, anderes Rennen.

**c) Fokus und Priorisierung bei unvollständiger Information.** Motor
reparieren oder Spoiler optimieren? Oft weiß man gar nicht, woran es
liegt. Man merkt nur, dass man langsamer ist. Das Spiel sollte diesen
Zustand abbilden — nicht als Zufall, sondern als Diagnoseproblem, bei
dem Messen selbst Zeit kostet.

### 3. Was ist eigentlich ein Burggraben?

Die offene Frage, die das Spiel stellen soll, ohne sie zu beantworten:
Gibt es technische Burggräben? Oder sind Formel-1-Wagen am Ende alle
ungefähr gleich, und der Unterschied liegt woanders — im Team, in den
Daten aus tausend Runden, in der Beziehung zum Reifenlieferanten, im
Regelwerk?

Ein Vorsprung, der in zwei Rennen eingeholt ist, war keiner.

Die Systematik dazu steht in [Burggräben](./moats.md) — Helmers sieben
Mächte, NFX zu Netzwerkeffekten, und die Gegenrede zum Datenburggraben.
Wenn beides gebaut wird, sollte das Spiel dieselbe Einteilung benutzen.

## Welche Mechanik das tragen könnte

Noch nicht entschieden, aber die Richtung:

- **Zwischen den Rennen wird gebaut, im Rennen wird gefahren.** Die
  Werkstattphase ist die eigentliche Entscheidung: begrenzte Zeit,
  mehrere Baustellen, unvollständiges Wissen darüber, welche davon
  die langsame ist.
- **Telemetrie kostet.** Man kann herausfinden, woran es liegt — aber
  Messen verbraucht die Zeit, die man zum Reparieren hätte.
- **Mehrere Strecken, nicht eine.** Und die Wahl, auf welcher man
  antritt, ist eine strategische: auf der vollen Strecke ist der Preis
  höher und der Platz knapper.
- **Gegner mit sichtbarem Budget.** Man soll sehen, dass sie mehr
  haben, und trotzdem Wege finden.
- **Kein Endsieg.** Wie im Gründungsspiel: mehrere Ausgänge, von denen
  keiner "gewonnen" heißt.

## Was dagegen spricht, und was zuerst zu klären wäre

- **Fahren können ist eine Fähigkeit, Gründen ist eine Entscheidung.**
  Wenn das Rennen Geschicklichkeit verlangt, misst das Spiel am Ende
  Reaktionszeit statt Urteilsvermögen. Entweder fährt der Wagen
  weitgehend allein und man entscheidet nur über Strategie — oder man
  nimmt bewusst in Kauf, dass es ein Geschicklichkeitsspiel mit einer
  Botschaft wird. Das ist die erste Frage, bevor irgendetwas gebaut
  wird.
- **Die Metapher kann kippen.** Rennen haben eine Ziellinie und einen
  Sieger. Firmen nicht. Wenn das Spiel das nicht auflöst, vermittelt
  es das Gegenteil von Punkt 1.
- **Aufwand.** Eine Draufsicht-Physik, Strecken, Gegner-KI: das ist
  ein Vielfaches des Gründungsspiels, das ohne Echtzeitphysik
  auskommt.

## Verwandtes im Haus

Der Gründungssimulator unter `/simulator` löst dieselbe Aufgabe mit
anderen Mitteln: Karten, eine Uhr, Entscheidungen mit Preis. Was dort
funktioniert hat und hier gelten sollte:

- Jede Zahl, die sich ändert, muss im Text daneben begründet sein.
- Fachwörter werden dort erklärt, wo sie zum ersten Mal fallen.
- Es gibt keine kostenlose gute Entscheidung.
- Der Gegner muss tatsächlich vorbeiziehen können, sonst ist er Deko.
