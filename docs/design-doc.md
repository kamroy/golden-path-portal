# Design Doc — Golden Path Portal

**Statut** : Draft
**Complémentaire de** : multi-tenant-platform (voir son design-doc.md)

## 1. Contexte et problème

`multi-tenant-platform` garantit l'isolation, la sécurité et la fiabilité
via des garde-fous (Kyverno, PodSecurity, quotas, NetworkPolicies). Mais
ces garde-fous ont un coût pour un développeur qui veut juste déployer un
nouveau service : il doit connaître la structure exacte du repo, écrire
des manifests conformes à `restricted` du premier coup (sinon rejet — voir
ADR-0001 de multi-tenant-platform), choisir le bon tenant, et savoir que
l'Ingress a besoin d'une NetworkPolicy dédiée.

**Résultat sans golden path** : soit le dev copie-colle un exemple existant
en espérant que ça marche (frictions, erreurs), soit il sollicite la
plateforme à chaque nouveau service (la plateforme devient un goulot
d'étranglement).

**Objectif** : réduire le temps entre "j'ai une idée de service" et "il
tourne en prod, conforme aux standards de la plateforme" à quelques
minutes, sans intervention manuelle de l'équipe plateforme.

## 2. Pourquoi un second projet plutôt qu'étendre le premier

`multi-tenant-platform` répond à la question *"comment le cluster protège
les tenants les uns des autres"*. Ce projet répond à une question
différente : *"comment un développeur interagit avec la plateforme au
quotidien"*. Les deux sont les deux moitiés classiques du platform
engineering (gouvernance vs expérience développeur) — les séparer reflète
cette distinction plutôt que de la diluer dans un seul repo.

## 3. Portée de la v1 (portail léger, pas Backstage)

Un choix assumé : pas de Backstage. Backstage résout ce problème à
l'échelle de dizaines d'équipes avec un investissement d'infrastructure
important (base de données, plugins, auth SSO...). Pour démontrer le
*concept* de golden path, un portail Node.js/Express minimal suffit et se
construit/maintient en une fraction du temps — le pattern compte plus que
l'outil.

## 4. Ce que fait le portail

1. **Catalogue** (`/`) : liste des services déjà enregistrés, avec leur
   tenant, statut, et lien vers leur repo
2. **Scaffolding** (`/new`) : formulaire (nom du service, tenant cible,
   port) qui génère :
   - `Deployment` + `Service` + `Ingress` conformes au standard
     `restricted` du premier coup (le template encode les bonnes pratiques,
     le développeur n'a pas à les connaître)
   - Un `Dockerfile` minimal
   - Un pipeline CI (GitHub Actions) qui build et pousse l'image
   - Les fichiers sont générés dans `generated/<service-name>/`, prêts à
     être copiés dans `multi-tenant-platform/tenants/<tenant>/` et commités
3. **Enregistrement catalogue** : chaque service généré est ajouté à
   `catalog.json`, consulté par la page d'accueil

## 5. Ce que la v1 ne fait PAS (limites assumées)

- Pas de push Git automatique — le développeur revoit et commite lui-même
  (évite de donner des credentials Git larges au portail, et garde un
  point de contrôle humain avant que ça touche au repo de plateforme)
- Pas d'authentification (démo locale)
- Un seul type de template (API HTTP simple) ; en v2, plusieurs templates
  (worker, cron, etc.)

## 6. Métrique de succès (même simulée pour la démo)

Temps entre "ouvrir le formulaire" et "avoir des manifests conformes prêts
à commit" : cible < 2 minutes, contre ~20-30 minutes en copiant/adaptant
un exemple existant à la main et en devinant les contraintes de sécurité.

## 7. Ce que ça démontre (angle recrutement)

- Compréhension que la gouvernance seule (projet 1) ne suffit pas — sans
  chemin pavé, les garde-fous deviennent de la friction plutôt que de la
  protection
- Capacité à scoper un outil interne au bon niveau d'investissement
  (portail léger plutôt que Backstage) plutôt que sur-ingénierer
- Le template encode les leçons apprises du projet 1 (PodSecurity
  restricted, PDB, probes) — la plateforme apprend de ses propres bugs et
  les rend impossibles à reproduire pour les futurs services
