# Format d'un cours Acadmy

Un cours est un fichier **YAML** (ou JSON) importé par l'enseignant IA (`importer_cours`, `PUT /api/ai/courses/{slug}`) ou depuis « Mes cours ». Le schéma de référence, validé à chaque import, est dans `packages/core/src/course-schema.ts` ; sa version JSON Schema est servie par `GET /api/ai/course-format`. Exemple complet : [`courses/economie-12-mois.yaml`](../courses/economie-12-mois.yaml).

## Principe : des semaines relatives

Les semaines sont numérotées de 1 à `nbSemaines`. Chaque apprenant choisit son **lundi de départ** : la semaine 1 commence ce lundi-là, et toutes les dates (activités, échéances, jalons) se calculent à partir de lui. Seuls les **événements** (conférences, festivals) ont des dates absolues.

## Structure

```yaml
slug: initiation-statistiques        # identifiant unique, en minuscules et tirets
titre: Initiation aux statistiques
resume: Les bases des statistiques en 8 semaines, avec Python.   # 400 caractères max
description: |                       # facultatif, Markdown
  Présentation, méthode, semaine type…
dateDebutConseillee: 2027-01-04      # facultatif, un lundi
heuresParSemaine: 4                  # facultatif
nbSemaines: 8
sourceUrl: https://…                 # facultatif

pauses:                              # semaines sans programme
  - { de: 5, a: 5, titre: Pause }
semainesAllegees: [4, 8]             # semaines de rattrapage (affichées comme telles)

modules:
  - code: M1                         # court et stable : sert de clé à la mise à jour
    titre: Statistique descriptive
    groupe: Partie 1                 # facultatif, regroupement affiché
    semaines: { de: 1, a: 4 }        # pas de chevauchement entre modules ni avec une pause
    objectifs:
      - Calculer et interpréter moyenne, médiane, écart-type.
    activites:
      - semaine: 1                   # doit tomber dans les semaines du module
        type: COURS                  # COURS | LECTURE | PRATIQUE | SYNTHESE
        titre: Chapitre 1 — Décrire une distribution
        detail: Lire le chapitre et faire les exercices 1 à 5.   # facultatif, Markdown
        lien: https://…              # facultatif
        duree: 90                    # facultatif, en minutes
        cle: s1-chapitre-1           # facultatif ; par défaut dérivée de la semaine et du titre
    rendus:
      - cle: fiche-m1                # unique dans le cours, stable d'une version à l'autre
        titre: Fiche M1
        type: FICHE                  # FICHE | NOTEBOOK | POINT_ETAPE | ESSAI | NOTES_CONFERENCE | AUTRE
        semaine: 4                   # semaine de l'échéance
        jour: 7                      # 1 = lundi … 7 = dimanche (défaut 7)
        bareme: 20                   # défaut 20
        consignes: |                 # Markdown, ce que l'apprenant doit rendre
          Une page de synthèse…
        criteres:                    # ce sur quoi l'enseignant IA juge le rendu
          - Les définitions sont exactes.

evenements:                          # dates absolues, heure de Paris
  - cle: conference-insee
    titre: Conférence de l'Insee
    debut: 2027-01-14T18:30          # AAAA-MM-JJ ou AAAA-MM-JJTHH:MM
    fin: 2027-01-14T20:00            # facultatif
    lieu: Paris et en ligne          # facultatif
    lien: https://…                  # facultatif
    dateIncertaine: true             # date à confirmer (affichée comme telle)
    pourquoi: Illustre le module 1.  # facultatif
    modules: [M1]

jalons:
  - { semaine: 4, jour: 7, titre: Point d'étape }

livres:
  - { module: M1, auteur: Jane Doe, titre: Les statistiques sans peine, annee: 2020, difficulte: FACILE, apport: Une introduction claire }
```

## Règles vérifiées à l'import

- `slug`, codes de module, clés de rendu et d'événement : uniques.
- Les modules et les pauses ne se chevauchent pas et restent entre 1 et `nbSemaines`.
- Chaque activité tombe dans les semaines de son module.
- Les modules cités par les événements et les livres existent.
- `dateDebutConseillee` est un lundi.

En cas d'erreur, l'import est refusé et la réponse liste chaque problème avec son chemin, par exemple `modules.1.activites.3.semaine : hors du module M2 (semaines 5 à 8)`.

## Mise à jour

Réimporter un cours avec le même `slug` le met à jour. La progression des apprenants et leurs rendus sont conservés, car les éléments sont rapprochés par leurs clés. Un rendu retiré du fichier mais déjà travaillé par quelqu'un est archivé, pas supprimé.
