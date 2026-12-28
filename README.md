# Mes films

Un carnet personnel des films que j'ai vus, placés sur une fresque selon l'époque qu'ils racontent.

- Chaque film a un titre, une année de sortie, une époque racontée (une année ou une période, y compris avant notre ère), un résumé et un avis.
- Des notes datées s'ajoutent à tout moment sur la fiche du film.
- La fresque se lit par époque racontée ou par date de sortie.

## Lancer en local

```bash
npm install
npm run dev
```

`npm test` vérifie les calculs, `npm run build` prépare la version en ligne.

## Mettre en ligne sur Vercel

Sur [vercel.com/new](https://vercel.com/new), importer le dépôt GitHub. Vercel reconnaît Vite, aucun réglage n'est nécessaire. Chaque `git push` met ensuite le site à jour.

## Installer sur l'iPhone

1. Ouvrir l'adresse Vercel dans Safari.
2. Toucher Partager, puis « Sur l'écran d'accueil ».
3. Ouvrir l'app depuis son icône, puis seulement ajouter les films : Safari et l'app installée ne partagent pas leurs données.

L'app s'ouvre en plein écran et fonctionne sans connexion après une première ouverture.

## Où sont les données

Les films sont enregistrés dans le navigateur (`localStorage`), pas sur un serveur. Ils ne passent pas d'un appareil à l'autre. « Exporter » (en haut sur téléphone) et « Importer » (en bas de la liste) servent à les sauvegarder ou à les déplacer. Tout le stockage passe par `src/films.ts`.
