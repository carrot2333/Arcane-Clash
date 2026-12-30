# Arcane Clash

[Seleção de idioma](README.md) · Português

Um RTS de pixel art 2D que funciona no navegador no Mac, Windows e Linux.

## Executar

Requer Node.js 20 ou superior. Não são necessárias dependências.

```bash
npm start
```

Abra `http://127.0.0.1:8080` em um navegador moderno.

## Controles

- **WASD / setas** ou **arrastar com o botão do meio**: mover a câmera.
- **Clique esquerdo / arrastar**: selecionar unidades azuis ou um edifício.
- **Clique direito**: mover, atacar, récolte cristais ou definir um ponto de reunição.
- **B**: alternar escavação do mineiro. **F**: alternar modo cerco da artilharia.
- Use a barra inferior para colocar edifícios, recrutar, reiniciar ou mudar o idioma.
- Clique no minimapa inferior direito para mover a câmera.

## Sistema de jogo

- Mapa de grama 96×96 com campos de cristais azuis, roxos e dourados.
- Colheita e entrega de cristais, geradores, energia, construção e filas de produção.
- EXP da equipe, desbloqueios de nível, ganhos por tempo, recompensas de combate e baliza XP central.
- Infantaria, veículos, apoio, artilharia, torres, chefes neutros e buffs da equipe.
- Destrua a base principal vermelha para vencer; perde se sua base azul for destruída.

## Verificações

```bash
npm run check
npm test
```
