# Arcane Clash

[Selección de idioma](README.md) · Español

Un RTS de pixel art 2D que funciona en el navegador en Mac, Windows y Linux.

## Descargar

No hay un instalador independiente. Descarga el código fuente desde el [repositorio de GitHub](https://github.com/carrot2333/Arcane-Clash):

- En GitHub, elige **Code → Download ZIP** y extrae el archivo, o
- clónalo con `git clone https://github.com/carrot2333/Arcane-Clash.git` y entra en el directorio `Arcane-Clash`.

## Cómo jugar

1. Selecciona unidades o edificios azules con clic izquierdo o selección por arrastre.
2. Haz clic derecho en un grupo de cristales para asignar cosechadoras; estas entregan cristales automáticamente a la base o estación de recepción más cercana.
3. Usa la barra inferior para construir generadores y reclutar unidades. Haz clic derecho en un edificio de producción para establecer su punto de reunión.
4. Protege tu base principal azul y destruye la base principal roja para ganar.
5. La EXP necesaria para el siguiente nivel es `350 + 250 × (k - 1)`, donde `k` es el nivel actual.

## Ejecutar

Se requiere Node.js 20 o superior. No se necesitan dependencias.

```bash
npm start
```

Abre `http://127.0.0.1:8080` en un navegador moderno.

## Controles

- **WASD / flechas** o **arrastrar con el botón izquierdo**: mover la cámara.
- **Clic izquierdo**: seleccionar unidades azules o un edificio. **Mayús + arrastrar con el botón izquierdo**: selección por área.
- **Clic derecho**: mover, atacar, recolectar cristales o establecer un punto de reunión.
- **B**: alternar excavación del minero. **F**: alternar modo sitio de artillería.
- Usa la barra inferior para colocar edificios, reclutar, reiniciar o cambiar idioma.
- Haz clic en el minimapa inferior derecho para mover la cámara.

## Sistema de juego

- Mapa de hierba 96×96 con campos de cristales azules, violetas y dorados.
- Recolección y entrega de cristales, generadores, energía, construcción y colas de producción.
- EXP de equipo, desbloqueos de nivel, ingresos por tiempo, recompensas de combate y baliza XP central.
- Infantería, vehículos, apoyo, artillería, torres, jefes neutrales y buffs de equipo.
- Destruye la base principal roja para ganar; pierdes si tu base azul es destruida.

## Verificaciones

```bash
npm run check
npm test
```
