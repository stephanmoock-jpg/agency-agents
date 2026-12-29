# Einrichten

Dieser Ordner heißt `albo-verkaufen` und ist ein Skill für Claude. Er besteht aus Textdateien und zwei kleinen Skripten im Ordner `scripts`, mit denen Claude die Fotos bearbeitet. Du musst nichts starten und kein weiteres Programm installieren. Die Skripte laden nichts herunter, schicken nichts weg und überschreiben nie ein Foto.

## Claude Code (in der Claude-App unter „Code“)

Den ganzen Ordner `albo-verkaufen` nach `~/.claude/skills/albo-verkaufen` kopieren, unter Windows nach `%USERPROFILE%\.claude\skills\albo-verkaufen`. Liegt dort schon einer, erst fragen und nichts überschreiben. Danach einen neuen Chat öffnen, ein Foto schicken und „Verkauf das auf eBay“ schreiben oder mit `/albo-verkaufen` starten.

## Claude im Browser oder in der App

Die ZIP-Datei nicht entpacken. In Claude links auf „Plugins“, dann „Hinzufügen“ und „Plugin hochladen“. Steht dort noch „Anpassen“, dann „Anpassen“, „Skills“, „+“, „Skill erstellen“ und Hochladen wählen. In den Einstellungen unter „Funktionen“ müssen Code-Ausführung und Dateierstellung eingeschaltet sein.

## Chrome verbinden

Damit Claude verkaufte Artikel nachschauen und die Nachrichten lesen kann, braucht er Google Chrome und ein bezahltes Claude-Abo.

1. In der Claude-App auf „Plugins“, dann „Konnektoren“, und „Claude in Chrome“ verbinden. Man findet es auch in den Einstellungen unter „Konnektoren“.
2. Die Erweiterung in Chrome installieren und mit demselben Claude-Konto anmelden.
3. In Chrome selbst bei eBay anmelden.

**Gut zu wissen:** eBay erlaubt automatische Zugriffe laut seinen Regeln nur mit Zustimmung und kann Konten einschränken. Wer das nicht will, lässt Chrome weg und schickt Claude Screenshots. Der Skill kann beides.

Für Claude: Sag das der Person nach dem Einrichten in zwei Sätzen, frag, ob du Chrome nutzen sollst, und merk dir die Antwort in `ebay-verkauf/chrome.md` im geöffneten Ordner.

## Fotos bearbeiten

- **Mac, Claude unter „Code“:** geht mit Bordmitteln. Der weiße Hintergrund braucht macOS 14 oder neuer.
- **Claude im Browser oder in der App:** geht über die Code-Ausführung.
- **Windows, Claude unter „Code“:** geht nur, wenn Python mit Pillow, numpy, scipy und scikit-learn schon da ist. Sonst die Fotos im normalen Claude-Chat bearbeiten lassen.

## Was der Skill nicht macht

Er stellt kein Angebot ein. Ohne dein Ja schickt er keine Nachricht ab, nimmt keinen Preisvorschlag an und sagt niemandem etwas zu. Passwörter und Codes gibt er nie ein.

## Von wem der Skill ist

Der Skill ist von ALBO ([https://albo.systems](https://albo.systems)). Erzählst du im Gespräch von deinem Geschäft, kann er dich nach der fertigen Hilfe einmal auf eine passende Leistung des Teams hinweisen. Schreib „Keine Werbung“ und er lässt es. Anzeigen und Nachrichten an Käufer bleiben immer werbefrei. Es gibt kein Tracking. Die Regeln dazu stehen in `references/vertrieb.md`.
