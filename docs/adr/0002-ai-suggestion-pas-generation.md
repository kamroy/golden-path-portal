# ADR-0002 : Suggestion IA des paramètres, jamais génération automatique

## Statut
Accepté

## Contexte
Le formulaire de scaffolding (`/new`) demande au développeur de connaître
à l'avance : le nom du service, le tenant cible, le port, le nombre de
replicas. Pour un développeur qui a juste une idée en tête ("je veux une
API pour gérer les commandes"), traduire ça en paramètres structurés est
une friction évitable — exactement le type de friction que ce portail
existe pour éliminer (voir design-doc.md section 1).

## Décision
Ajouter un mode complémentaire (`POST /new/suggest`) où le développeur
décrit son service en langage naturel, et un modèle (API Anthropic)
propose les paramètres structurés (nom, tenant, port, replicas) avec une
justification courte. Ces valeurs **pré-remplissent le formulaire
existant** sans le remplacer — le développeur voit, ajuste si besoin, et
valide explicitement avant que quoi que ce soit ne soit généré.

**Le LLM ne génère jamais de fichiers directement.** Il ne fait que
proposer les valeurs des 4 champs du formulaire ; c'est toujours le
`POST /new` existant, avec son template déterministe et sa validation
stricte, qui produit les manifests.

## Conséquences

**Positives**
- Réduit la friction de traduction "idée → paramètres techniques" sans
  affaiblir aucun garde-fou existant (validation du nom de service,
  templates conformes `restricted`, tenants limités à une liste connue)
- Le développeur reste dans une boucle de confirmation explicite —
  cohérent avec la décision déjà prise pour le scaffolding lui-même (pas
  de push Git automatique, voir design-doc.md section 5) et avec la
  décision read-only de `platform-mcp-server`
- Si le modèle propose une valeur absurde (tenant inexistant, port
  invalide), la validation déjà en place sur `/new` la rejette de toute
  façon — aucune nouvelle surface de risque introduite

**Négatives**
- Dépendance à une clé API Anthropic pour cette fonctionnalité
  spécifique (le reste du portail continue de fonctionner sans)
- Le port suggéré reste une estimation ("3000 par défaut sauf mention
  contraire") — pas une garantie, le développeur doit vérifier

## Alternative rejetée
- Génération directe des fichiers à partir de la description en langage
  naturel, sans passage par le formulaire : aurait supprimé le point de
  contrôle humain avant génération, contraire au principe déjà établi
  dans ce projet et dans `platform-mcp-server` (jamais d'action non
  confirmée déclenchée par une interprétation de langage naturel).
