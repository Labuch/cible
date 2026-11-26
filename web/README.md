# Cible

Jeu de rapidité à plusieurs (2 à 8 joueurs), chacun sur son téléphone.

1. Une question pour tout le monde, toujours affichée : « Cite une capitale européenne ».
2. Chacun son tour, **5 secondes** pour répondre à voix haute. Le téléphone du joueur
   dont c'est le tour affiche « À toi ! » en plein écran.
3. Ce sont **les autres joueurs** qui jugent sur leur téléphone : **Valider** (la main
   passe au suivant) ou **Erreur** (le joueur est éliminé). Le premier jugement compte.
4. Réponse refusée, ou personne n'a validé à temps : éliminé. Le dernier joueur en lice
   gagne la manche.

## Architecture

Même modèle que Tic Tac Tron : ce front se connecte au service de rooms `ws-game`
du backend Go (`/ws/{room}`). Contrairement à Tic Tac Tron (mode relais), la partie
est arbitrée côté serveur par l'engine `server/internal/cible`, qui gère
aussi le chrono de 5 s (minuteur de room `wsgame.TimedEngine`).

## Lancer en local

```bash
npm i
npm run dev
```

Le front vise `ws://localhost:8080` en développement (`VITE_WS_URL` pour changer) :
lancer aussi le backend Go (`cd backend/goServer && go run ./cmd/server`).
