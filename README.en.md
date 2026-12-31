# Arcane Clash

[Language selection](README.md) · English

A browser-based 2D pixel-art RTS for Mac, Windows and Linux.

## Run

Requires Node.js 20 or newer. No package dependencies are required.

```bash
npm start
```

Open `http://127.0.0.1:8080` in a modern browser.

## Controls

- **WASD / arrow keys** or **middle-mouse drag**: move the camera.
- **Left-click / drag**: select blue units or a building.
- **Right-click**: move, attack, harvest a crystal cluster, or set a rally point.
- **B**: toggle miner burrow. **F**: toggle artillery siege mode.
- Use the bottom bar to place buildings, train units, restart, or change language.
- Click the bottom-right minimap to jump the camera.

## Game systems

- 96×96 grass map with blue, purple and gold crystal fields.
- Harvesters, crystal delivery, generators, energy, construction and production queues.
- Team EXP, level unlocks, time income, combat rewards and the center XP beacon.
- Infantry, vehicles, support units, siege units, towers, neutral bosses and team buffs.
- Destroy the red main base to win; lose your blue main base to lose.

## Verification

```bash
npm run check
npm test
```
