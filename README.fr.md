# Arcane Clash

[Sélection des langues](README.md) · Français

Un RTS 2D pixel art fonctionnant dans le navigateur sur Mac, Windows et Linux.

## Télécharger

Il n'y a pas d'installateur autonome. Téléchargez le code source depuis le [dépôt GitHub](https://github.com/carrot2333/Arcane-Clash) :

- Sur GitHub, choisissez **Code → Download ZIP** puis extrayez l'archive, ou
- clonez avec `git clone https://github.com/carrot2333/Arcane-Clash.git` puis entrez dans le dossier `Arcane-Clash`.

## Jouer

1. Sélectionnez les unités ou bâtiments bleus avec le clic gauche ou la sélection par zone.
2. Faites un clic droit sur un cristal pour assigner les moissonneurs ; ils livrent automatiquement les cristaux à la base ou station de réception la plus proche.
3. Utilisez la barre inférieure pour construire des générateurs et recruter des unités. Faites un clic droit sur un bâtiment de production pour définir son point de rassemblement.
4. Protégez votre base bleue et détruisez la base principale rouge pour gagner.
5. L'EXP nécessaire pour le niveau suivant est `350 + 250 × (k - 1)`, où `k` est le niveau actuel.

## Lancer

Node.js 20 ou supérieur est requis. Aucune dépendance n'est nécessaire.

```bash
npm start
```

Ouvrez `http://127.0.0.1:8080` dans un navigateur moderne.

## Commandes

- **WASD / flèches** ou **glisser avec le bouton gauche** : déplacer la caméra.
- **Clic gauche** : sélectionner les unités bleues ou un bâtiment. **Maj + glisser au gauche** : sélection par zone.
- **Clic droit** : déplacer, attaquer, récolter un cristal ou définir un point de rassemblement.
- **B** : basculer le terrage du mineur. **F** : basculer le mode siège de l'artillerie.
- Utilisez la barre inférieure pour placer des bâtiments, recruter, recommencer ou changer de langue.
- Cliquez sur la minicarte en bas à droite pour déplacer la caméra.

## Système de jeu

- Carte herbe de 96×96 avec cristaux bleus, violets et dorés.
- Récolte et livraison des cristaux, générateurs, énergie, construction et files de production.
- EXP d'équipe, déblocages de niveau, revenus temporels, récompenses de combat et balise XP centrale.
- Infanterie, véhicules, unités de soutien, artillerie, tours, boss neutres et buffs d'équipe.
- Détruisez la base principale rouge pour gagner ; perdez si votre base bleue est détruite.

## Vérifications

```bash
npm run check
npm test
```
