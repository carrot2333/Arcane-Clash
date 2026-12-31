# Arcane Clash

[Sprachauswahl](README.md) · Deutsch

Ein browserbasiertes 2D-Pixelart-RTS für Mac, Windows und Linux.

## Herunterladen

Es gibt keinen eigenständigen Installer. Lade den Quellcode von dem [GitHub-Repository](https://github.com/carrot2333/Arcane-Clash) herunter:

- Wähle auf GitHub **Code → Download ZIP** und entpacke das Archiv, oder
- klone mit `git clone https://github.com/carrot2333/Arcane-Clash.git` und wechsle in das Verzeichnis `Arcane-Clash`.

## Spielanleitung

1. Wähle blaue Einheiten oder Gebäude mit Linksklick oder Ziehen aus.
2. Klicke mit Rechtsklick auf einen Kristallcluster, um Erntefahrzeuge zuzuweisen; sie liefern Kristalle automatisch zur nächsten Basis oder Empfangsstation.
3. Nutze die untere Leiste zum Bauen von Generatoren und Rekrutieren von Einheiten. Rechtsklicke auf ein Produktionsgebäude, um den Sammelpunkt festzulegen.
4. Schütze deine blaue Hauptbasis und zerstöre die rote Hauptbasis, um zu gewinnen.
5. Die für die nächste Stufe benötigte EXP beträgt `350 + 250 × (k - 1)`, wobei `k` die aktuelle Stufe ist.

## Starten

Node.js 20 oder neuer wird benötigt. Keine Abhängigkeiten erforderlich.

```bash
npm start
```

Öffne `http://127.0.0.1:8080` in einem modernen Browser.

## Steuerung

- **WASD / Pfeiltasten** oder **Linksklick-Ziehen**: Kamera bewegen.
- **Linksklick**: blaue Einheiten oder ein Gebäude auswählen. **Shift + Linksklick-Ziehen**: Bereich auswählen.
- **Rechtsklick**: bewegen, angreifen, Kristall ernten oder Sammelpunkt setzen.
- **B**: Minen-Bohren umschalten. **F**: Artillerie-Belagerungsmodus umschalten.
- Nutze die untere Leiste zum Platzieren von Gebäuden, Rekrutieren, Neustart und Sprachwechsel.
- Klicke auf die Minikarte unten rechts, um die Kamera zu springen zu lassen.

## Spielsysteme

- 96×96-Grass-Karte mit blauen, violetten und goldenen Kristallfeldern.
- Kristallernte und -lieferung, Generatoren, Energie, Bau und Produktionswarteschlangen.
- Team-EXP, Stufenfreischaltungen, Zeiteinkommen, Kampfbelochnungen und zentrale XP-Bake.
- Infanterie, Fahrzeuge, Unterstützung, Belagerungseinheiten, Türme, neutrale Bosse und Team-Buffs.
- Zerstöre die rote Hauptbasis zum Sieg; verliere, wenn deine blaue Basis zerstört wird.

## Prüfungen

```bash
npm run check
npm test
```
