# Arcane Clash

A browser-based 2D pixel-art RTS for Mac, Windows and Linux.

## Languages / 語言

- [简体中文](README.zh-CN.md)
- [繁體中文](README.zh-TW.md)
- [English](README.en.md)
- [Français](README.fr.md)
- [Deutsch](README.de.md)
- [Español](README.es.md)
- [Português](README.pt.md)
- [日本語](README.ja.md)
- [한국어](README.ko.md)

## Download

There is no standalone installer. Download the source code from the [GitHub repository](https://github.com/carrot2333/Arcane-Clash):

- On GitHub, choose **Code → Download ZIP** and extract the archive, or
- clone it with `git clone https://github.com/carrot2333/Arcane-Clash.git` and enter the `Arcane-Clash` directory.

## How to play

1. Select blue units or buildings with left-click or drag selection.
2. Right-click a crystal cluster to assign harvesters; they automatically deliver crystals to the nearest base or receiving station.
3. Use the bottom bar to build generators and train units. Right-click a production building to set its rally point.
4. Protect your blue main base and destroy the red main base to win.
5. The EXP required for the next level is `350 + 250 × (k - 1)`, where `k` is the current level.

## Quick start

Requires Node.js 20 or newer. No package dependencies are required.

```bash
npm start
```

Open `http://127.0.0.1:8080` in a modern browser. The local server binds only to `127.0.0.1`.

## Controls

- **WASD / arrow keys** or **left-mouse drag**: move the camera.
- **Left-click**: select blue units or a building. **Shift + left-drag**: box-select units.
- **Right-click**: move, attack, harvest a crystal cluster, or set a production building's rally point.
- **B**: toggle miner burrow. **F**: toggle artillery siege mode.
- Use the bottom bar to place buildings, train units, restart, or change language.
- The bottom-right minimap shows resources, entities and the current camera rectangle; click it to jump.

## Game systems

- 96×96 tile grass map with blue, purple and gold crystal fields.
- Harvesters, crystal delivery, generators, energy, construction and production queues.
- Team EXP, level unlocks, time income, mining/training/kill/building rewards and the center XP beacon.
- Multiple infantry, vehicles, support and siege units, defensive towers, neutral bosses and team buffs.
- Destroy the red main base to win; lose your blue main base to lose.

## Verification

```bash
npm run check
npm test
```

The tests cover map/resource setup, EXP, construction, production, damage, winning, harvesting and instantiation of every unit and boss definition.
