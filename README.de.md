# Arcane Clash

[Sprachauswahl](README.md) · Deutsch

Ein kleines 2D-Pixelart-RTS, das vollständig im Browser läuft. Das Spiel füllt den Bildschirm, die Kontrollleiste befindet sich unter dem Schlachtfeld.

## Starten

```bash
python3 -m http.server 8080
```

Öffne `http://localhost:8080` in einem modernen Browser. Es werden keine Abhängigkeiten benötigt.

## Steuerung

- **Linksklick** auf eine blaue Einheit oder ein **Ziehen** eines Rahmens zum Auswählen.
- **Rechtsklick** auf den Boden, um ausgewählte Einheiten zu bewegen.
- **Rechtsklick** auf eine feindliche Einheit oder die rote Basis zum Angreifen.
- Nutze **Infanterie** und **Panzer** in der unteren Leiste zum Rekrutieren.
- Nutze **Neu starten** für eine neue Partie.
- Nutze das Menü **Sprache**, um die Oberfläche zu wechseln.

## Einheiten

- **Infanterie**: 50 Ressourcen, schnell und günstig.
- **Panzer**: 150 Ressourcen, langsamer, aber viel widerstandsfähiger.

Beide Seiten erhalten langsam Ressourcen. Die rote Seite wird von einer einfachen KI gesteuert.

## Ziel

Zerstöre die rote Basis, um zu gewinnen. Wenn deine blaue Basis zerstört wird, verlierst du.

## Prüfungen

```bash
npm test
npm run check
```
