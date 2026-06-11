# BATISHOP

Vitrine e-commerce 3D du réseau **ShopNow** (14 boutiques IT/ES). La page d'accueil
déconstruit une maison au scroll (toiture → charpente → isolation → murs → pièces),
chaque élément étant cliquable et renvoyant vers son rayon, lui-même connecté au
catalogue réel des boutiques partenaires (~208 000 produits, liens directs vers les fiches).

Stack : **Vite** + **Three.js** (scène 100 % procédurale, zéro asset externe) + **GSAP ScrollTrigger**.

## Développement

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # → dist/ (statique)
npm run preview
```

## Pages

| Fichier | Rôle |
|---|---|
| `index.html` | Hero 3D scrollé + à propos + catalogue + rayons |
| `menuiserie.html` | Page de vente rayon (rendus studio) |
| `rayon.html?cat=…` | Rayon générique branché sur le réseau ShopNow |

## Pipeline catalogue (`tools/crawl/`)

Regénère les données réseau (sortie versionnée : `src/data/network.json` + `counts.json`).
Les données brutes intermédiaires (`tools/crawl/out/`) ne sont pas versionnées.

```bash
node tools/crawl/crawl.mjs        # sitemaps → produits + catégories
node tools/crawl/categories.mjs   # API markeplay → appartenance produit↔catégorie + prix
node tools/crawl/images.mjs       # 1re photo (og:image) des produits échantillonnés
node tools/crawl/aggregate.mjs    # mapping → src/data/network.json
```

## Déploiement

Site **100 % statique** : déployer le contenu de `dist/` à la **racine** d'un domaine
(Hostinger, Vercel, Netlify…). Si servi depuis un sous-dossier, définir `base: './'`
dans `vite.config.js`.
