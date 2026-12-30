# Arcane Clash

[Language selection](README.md) · English

A tiny 2D pixel-art RTS that runs entirely in the browser. The game fills the screen, with the control bar below the battlefield.

## Run

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in a modern browser. No dependencies are required.

## Controls

- **Left-click** a blue unit, or drag a box, to select it.
- **Right-click** the ground to move the selected units.
- **Right-click** an enemy unit or the red base to attack it.
- Use **Infantry** and **Tank** in the bottom bar to train units.
- Use **Restart** to start a new match.
- Use the **Language** menu to switch the interface.

## Units

- **Infantry**: 50 resources, fast and cheap.
- **Tank**: 150 resources, slower but much tougher.

Both sides slowly gain resources. The red side is controlled by a simple AI.

## Goal

Destroy the red base to win. If your blue base is destroyed, you lose.

## Checks

```bash
npm test
npm run check
```
