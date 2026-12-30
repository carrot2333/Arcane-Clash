# Arcane Clash

[Selección de idioma](README.md) · Español

Un RTS de pixel art 2D que funciona en el navegador en Mac, Windows y Linux.

## Ejecutar

Se requiere Node.js 20 o superior. No se necesitan dependencias.

```bash
npm start
```

Abre `http://127.0.0.1:8080` en un navegador moderno.

## Controles

- **WASD / flechas** o **arrastrar con el botón central**: mover la cámara.
- **Clic izquierdo / arrastrar**: seleccionar unidades azules o un edificio.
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
