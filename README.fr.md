# Arcane Clash

[Sélection des langues](README.md) · Français

Un petit RTS 2D pixel art qui fonctionne entièrement dans le navigateur. Le jeu occupe tout l'écran, avec la barre de contrôle sous le champ de bataille.

## Lancer

```bash
python3 -m http.server 8080
```

Ouvrez `http://localhost:8080` dans un navigateur moderne. Aucune dépendance n'est requise.

## Commandes

- **Clic gauche** sur une unité bleue, ou **glisser** un rectangle, pour la sélectionner.
- **Clic droit** sur le sol pour déplacer les unités sélectionnées.
- **Clic droit** sur une unité ennemie ou la base rouge pour attaquer.
- Utilisez **Infanterie** et **Char** dans la barre du bas pour recruter.
- Utilisez **Recommencer** pour une nouvelle partie.
- Utilisez le menu **Langue** pour changer l'interface.

## Unités

- **Infanterie** : 50 ressources, rapide et bon marché.
- **Char** : 150 ressources, plus lent mais beaucoup plus résistant.

Les deux camps gagnent lentement des ressources. Le camp rouge est contrôlé par une IA simple.

## Objectif

Détruisez la base rouge pour gagner. Si votre base bleue est détruite, vous perdez.

## Vérifications

```bash
npm test
npm run check
```
