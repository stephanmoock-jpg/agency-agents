# Aus den Fotos Produktfotos machen

Du bearbeitest die Fotos selbst, mit den Skripten in `scripts/`. Ziel für das erste Bild der Anzeige: der Gegenstand gerade, scharf und hell in der Mitte, quadratisch, weißer Hintergrund, weicher Schatten. Mach das ungefragt, sobald Fotos für eine Anzeige da sind.

## Was nie verändert wird

Der Käufer bekommt den Gegenstand, den er auf dem Foto sieht. Deshalb bleiben Kratzer, Flecken, Abrieb, Farbe, Form und Lieferumfang genau so, wie sie sind. Nichts wegretuschieren, nichts dazumalen, kein Bildmodell benutzen, auch wenn die Person darum bittet. Sag dann kurz, dass ein verschwiegener Mangel zur Rückgabe führt, und biete eine Nahaufnahme vom Mangel an.

Erlaubt ist nur, was für das ganze Foto gleich gilt: drehen, zuschneiden, heller, Farbstich raus, etwas schärfer. Dazu der Hintergrund. Das Original bleibt immer liegen, die Skripte überschreiben nichts.

## So gehst du vor

1. **Jedes Foto ansehen.** Steht es schief oder auf der Seite? Ist der ganze Gegenstand drauf? Such das beste Foto für das erste Bild aus.
2. **Passendes Skript starten.** Der Pfad gilt ab dem Ordner dieses Skills.
   - Mac: `osascript -l JavaScript scripts/foto_mac.js FOTO`
   - Sonst, auch im normalen Claude: `python3 scripts/foto_python.py FOTO --rahmen x,y,b,h`. Der Rahmen umschließt den ganzen Gegenstand knapp. 

   Alle Orte sind Anteile von 0 bis 1, gemessen von links oben im ganzen, schon gedrehten Foto. Speichere Versuche in einem Zwischenordner und leg nur das fertige Bild neben das Original, als `NAME-produktfoto.jpg`.
3. **Prüfbild und Ergebnis ansehen, beide.** Im Prüfbild ist rot, was wegfällt, beim Python-Skript mit Raster von 0.1 bis 0.9. Es warnt nicht, wenn beim Freistellen ein Stück verloren geht, das siehst nur du. Geh den Rand einmal ganz herum: Fehlt ein Stück vom Gegenstand, ein Knopf, ein Kabel, ein Gurt? Hängt noch Hintergrund dran? Sind alle Mängel aus dem Original noch zu sehen? Stimmt die Farbe?
4. **Nachbessern.** Nach höchstens fünf Läufen je Foto nimmst du die Fassung mit echtem Hintergrund. Bei Fransen, Fell, losen Kabeln oder Glas im Python-Skript gleich nach dem zweiten.
5. **Zeigen.** Bearbeitetes Foto und Original nebeneinander nennen oder ausgeben. In einem Satz sagen, was du gemacht hast. Das Prüfbild ist nur für dich.

## Nachbessern

| Du siehst | Mach |
|---|---|
| liegt auf der Seite oder schief | `--drehen 90`, `--drehen -3` (im Uhrzeigersinn, minus dagegen) |
| zu dunkel, etwa weil ein Fenster im Bild ist | `--heller 0.8`, höchstens `1.5`. Schwarzes muss schwarz bleiben |
| Gelb- oder Blaustich | `--neutral x,y` auf eine Stelle, die in echt weiß oder grau ist, etwa Papier oder Wand. Gibt es keine, lass die Farbe |
| Mac: fremde Sachen mit drauf | `--teile 1`. Die Nummern stehen in der Ausgabe |
| Python: ein Stück vom Gegenstand fehlt | `--dabei x,y,b,h`, mehrfach möglich. Der Kasten muss ganz im Gegenstand liegen, sonst kommt Hintergrund mit. Schräge Teile mit mehreren kleinen Kästen |
| Python: Hintergrund hängt noch dran | `--weg x,y,b,h` auf diese Stelle, mehrfach möglich |
| heller Gegenstand verschwindet im Weiß | `--hintergrund ruhig` |
| der Rand ist ausgefranst oder ein Teil hört mitten im Weiß auf | `--hintergrund original`, dazu wenn nötig `--ausschnitt x,y,b,h` auf den Gegenstand. Der Ausschnitt wirkt nur hier |

Ein sauberes Foto mit echtem Hintergrund ist besser als ein ausgefranstes auf Weiß. Gib nie ein Bild ab, auf dem dem Gegenstand etwas fehlt. Ein dünner dunkler Saum auf Weiß ist in Ordnung, sag ihn aber dazu. Auch ein Netzkabel gehört zum Gegenstand. Fehlt es in der weißen Fassung, bitte um ein Foto, auf dem es aufgerollt daneben liegt.

## Wenn das Foto zu schlecht ist

Ist der Gegenstand abgeschnitten, liegt etwas Fremdes direkt daneben, ist er unscharf, sehr dunkel oder dunkel auf dunkel, rettet das keine Bearbeitung. Sag das ehrlich, gib die beste Fassung mit echtem Hintergrund ab und sag in einem Satz, wie das neue Foto gelingt: am Fenster bei Tageslicht, ohne Blitz, auf einem Bettlaken in einer anderen Farbe, alles drauf, etwas Platz am Rand.

## Welche Fotos bekommen Weiß?

Nur das erste Bild und höchstens noch die Rückseite. Nahaufnahmen von Mängeln, Typenschild und Zubehör: `--hintergrund original --schaerfe 0`, nur drehen und zuschneiden. Der Mangel gehört als eigenes Foto in die Anzeige.

## Wenn etwas fehlt

Meldet das Skript, dass etwas fehlt, installiere nichts von dir aus. Mach, was noch geht (`--hintergrund original`), und sag der Person: Den weißen Hintergrund kann eBay beim Einstellen selbst machen, oder sie schickt das Foto im normalen Claude-Chat, dort sind die nötigen Pakete in der Regel dabei. Ein Bildschirmfoto statt des echten Fotos ist zu klein, frag nach der Originaldatei.
