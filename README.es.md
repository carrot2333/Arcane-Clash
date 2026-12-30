# Arcane Clash

[Selección de idioma](README.md) · Español

Un pequeño RTS de pixel art 2D que funciona por completo en el navegador. El juego ocupa toda la pantalla, con la barra de control debajo del campo de batalla.

## Ejecutar

```bash
python3 -m http.server 8080
```

Abre `http://localhost:8080` en un navegador moderno. No se necesitan dependencias.

## Controles

- **Clic izquierdo** en una unidad azul o **arrastra** un rectángulo para seleccionar.
- **Clic derecho** en el suelo para mover las unidades seleccionadas.
- **Clic derecho** en una unidad enemiga o la base roja para atacar.
- Usa **Infantería** y **Tanque** en la barra inferior para reclutar.
- Usa **Reiniciar** para una nueva partida.
- Usa el menú **Idioma** para cambiar la interfaz.

## Unidades

- **Infantería**: 50 recursos, rápida y barata.
- **Tanque**: 150 recursos, más lento pero mucho más resistente.

Ambos bandos obtienen recursos lentamente. El bando rojo está controlado por una IA sencilla.

## Objetivo

Destruye la base roja para ganar. Si tu base azul es destruida, pierdes.

## Verificaciones

```bash
npm test
npm run check
```
