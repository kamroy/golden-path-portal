# ADR-0001 : Portail léger custom plutôt que Backstage

## Statut
Accepté

## Contexte
Besoin d'un point d'entrée self-service pour que les développeurs
scaffoldent de nouveaux services conformes aux standards de la plateforme
(`multi-tenant-platform`) sans intervention manuelle de l'équipe
plateforme. Backstage est l'outil de référence de l'industrie pour ce
besoin (catalogue, scaffolding, TechDocs, plugins).

## Décision
Construire un portail Node.js/Express minimal plutôt qu'installer et
configurer Backstage.

## Conséquences

**Positives**
- Temps de mise en place en heures plutôt qu'en jours (pas de base de
  données à opérer, pas de plugins à configurer, pas de SSO à intégrer)
- Le code reste entièrement lisible et modifiable — utile pour démontrer
  la logique de golden path elle-même, pas la capacité à configurer un
  outil tiers
- Empreinte ressources minimale, cohérent avec un environnement de démo
  local (k3s/WSL)

**Négatives**
- Ne scale pas : pas de plugins d'écosystème (TechDocs, intégrations
  CI/CD riches, gestion de permissions fine), pas de communauté ni de
  maintenance mutualisée
- Fonctionnalités de catalogue basiques (JSON plat) plutôt qu'un vrai
  modèle de données (relations entre services, propriétaires, domaines)

## Quand reconsidérer
Ce choix est correct pour < 20 services et une équipe plateforme de 1 à 3
personnes. Au-delà, ou si les équipes consommatrices dépassent 5-10,
migrer vers Backstage devient probablement rentable — l'investissement
initial se justifie par la mutualisation de la maintenance.

## Alternative rejetée
- Backstage dès la v1 : sur-ingénierie pour la portée actuelle du besoin,
  aurait détourné le temps de développement de la logique de golden path
  elle-même vers de la configuration d'outil tiers.
