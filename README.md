# Golden Path Portal

Portail self-service minimal qui permet à un développeur de scaffolder un
nouveau service conforme aux standards de sécurité de
[`multi-tenant-platform`](../multi-tenant-platform) en quelques clics,
sans avoir à connaître les contraintes PodSecurity/NetworkPolicy en détail.

## Le problème

`multi-tenant-platform` applique des garde-fous stricts (PodSecurity
`restricted`, quotas, NetworkPolicies deny-all). Sans chemin balisé, un
développeur découvre ces contraintes par l'échec — exactement ce qui
s'est produit lors du premier déploiement de `demo-api` sur cette
plateforme (voir l'historique du projet). Ce portail rend cette découverte
impossible : le template encode déjà les bonnes pratiques.

➡️ Voir le [design doc complet](docs/design-doc.md) pour le contexte, et
[ADR-0001](docs/adr/0001-portail-leger-vs-backstage.md) pour le choix
d'un portail léger plutôt que Backstage.

## Démarrage rapide

```bash
npm install
npm start
```

Ouvre `http://localhost:4000`.

## Ce que ça fait

1. **`/`** — catalogue des services déjà scaffoldés
2. **`/new`** — formulaire qui génère, dans `generated/<service>/` :
   - `k8s-manifests.yaml` : Deployment (conforme `restricted` dès le
     départ), Service, Ingress, PodDisruptionBudget, NetworkPolicy dédiée
   - `Dockerfile` minimal
   - `.github-workflow.yaml` : pipeline CI de base
3. **Suggestion IA (optionnelle)** — sur `/new`, décris ton service en
   langage naturel ("une API qui gère les commandes, faible trafic, pour
   team-b") et un modèle pré-remplit les 4 champs du formulaire avec sa
   justification. **Rien n'est généré à ce stade** — tu vérifies/ajustes,
   puis cliques toi-même sur "Générer les manifests". Voir
   [ADR-0002](docs/adr/0002-ai-suggestion-pas-generation.md) pour le
   raisonnement complet.

   Nécessite une clé API Anthropic :
   ```bash
   export ANTHROPIC_API_KEY="sk-ant-..."
   ```
   Le reste du portail (catalogue, scaffolding classique) fonctionne
   sans cette variable.

## Intégrer un service généré dans la plateforme

Le portail ne pousse rien automatiquement (choix assumé, voir design-doc
section 5 — garder un point de contrôle humain avant de toucher au repo
de plateforme). La page de confirmation affiche les commandes exactes,
en séparant bien deux préoccupations :

- Les **manifests K8s** vont dans `multi-tenant-platform/tenants/<tenant>/`
  (à plat — c'est ce que surveille ArgoCD)
- Le **Dockerfile/code applicatif** va dans
  `multi-tenant-platform/services/<tenant>/<service>/` (jamais dans
  `tenants/`, qu'ArgoCD interpréterait à tort comme des manifests)

Une fois poussé, ArgoCD synchronise automatiquement (auto-sync déjà
configuré sur les Applications tenants) — le service est en prod en moins
d'une minute, sans intervention de l'équipe plateforme.

## Structure du repo

```
.
├── docs/                 # Design doc + ADR
├── templates/             # Templates EJS : la logique du golden path
│   └── api-service/        # Deployment/Service/Ingress/PDB/NetworkPolicy/Dockerfile/CI
├── views/                 # Interface web (EJS)
├── server.js               # Serveur Express
└── catalog.json            # Catalogue des services (persistance simple)
```

## Limites assumées (v1)

- Pas d'authentification (démo locale)
- Pas de push Git automatique (contrôle humain volontaire)
- Un seul type de template (API HTTP) — voir ADR-0001 pour le seuil à
  partir duquel migrer vers Backstage devient pertinent
