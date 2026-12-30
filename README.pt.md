# Arcane Clash

[Seleção de idioma](README.md) · Português

Um pequeno RTS de pixel art 2D que funciona totalmente no navegador. O jogo ocupa a tela inteira, com a barra de controle abaixo do campo de batalha.

## Executar

```bash
python3 -m http.server 8080
```

Abra `http://localhost:8080` em um navegador moderno. Nenhuma dependência é necessária.

## Controles

- **Clique esquerdo** em uma unidade azul ou **arraste** um retângulo para selecionar.
- **Clique direito** no chão para mover as unidades selecionadas.
- **Clique direito** em uma unidade inimiga ou na base vermelha para atacar.
- Use **Infantaria** e **Tanque** na barra inferior para recrutar.
- Use **Reiniciar** para uma nova partida.
- Use o menu **Idioma** para alterar a interface.

## Unidades

- **Infantaria**: 50 recursos, rápida e barata.
- **Tanque**: 150 recursos, mais lento, mas muito mais resistente.

Os dois lados obtêm recursos lentamente. O lado vermelho é controlado por uma IA simples.

## Objetivo

Destrua a base vermelha para vencer. Se sua base azul for destruída, você perde.

## Verificações

```bash
npm test
npm run check
```
