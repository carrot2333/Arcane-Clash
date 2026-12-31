# Arcane Clash

[Seleção de idioma](README.md) · Português

Um RTS de pixel art 2D que funciona no navegador no Mac, Windows e Linux.

## Baixar

Não há um instalador independente. Baixe o código-fonte do [repositório no GitHub](https://github.com/carrot2333/Arcane-Clash):

- No GitHub, escolha **Code → Download ZIP** e extraia o arquivo, ou
- clone com `git clone https://github.com/carrot2333/Arcane-Clash.git` e entre no diretório `Arcane-Clash`.

## Como jogar

1. Selecione unidades ou edifícios azuis com clique esquerdo ou seleção por arrastar.
2. Clique com o botão direito em um grupo de cristais para designar colheitadeiras; elas entregam cristais automaticamente à base ou estação de recebimento mais próxima.
3. Use a barra inferior para construir geradores e recrutar unidades. Clique com o botão direito em um edifício de produção para definir o ponto de encontro.
4. Proteja sua base principal azul e destrua a base principal vermelha para vencer.
5. A EXP necessária para o próximo nível é `350 + 250 × (k - 1)`, em que `k` é o nível atual.

## Executar

Requer Node.js 20 ou superior. Não são necessárias dependências.

```bash
npm start
```

Abra `http://127.0.0.1:8080` em um navegador moderno.

## Controles

- **WASD / setas** ou **arrastar com o botão esquerdo**: mover a câmera.
- **Clique esquerdo**: selecionar unidades azuis ou um edifício. **Shift + arrastar com o botão esquerdo**: seleção por área.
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
