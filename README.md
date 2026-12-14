# Atelier d'écriture

Un atelier d'écriture de poche : composez votre session d'exercices, tirez des consignes au hasard et écrivez avec un minuteur.

**Démo : [blacg13.github.io/atelier](https://blacg13.github.io/atelier/)**

![Aperçu sur ordinateur](docs/apercu-ordinateur.png)

## Fonctionnalités

- **Inspiration** : tirez de 1 à 12 mots, rares (environ 1 400 mots, chacun lu moins d’une fois par million de mots) ou courants (environ 1 700 mots).
- **Échauffement**, en 5 catégories :
  - **poésie à forme fixe** : haïku, sonnets, ballade, rondeau, pantoum, limerick…
  - **Oulipo** : une cinquantaine de contraintes (lipogramme, S+7, boule de neige…), avec un exemple quand il y en a un ;
  - **poésie aléatoire** : nombre de vers, mètre et rimes tirés au hasard, parfois avec une contrainte bonus ;
  - **définition** : inventer la définition d'un mot rare ;
  - **autres exercices** : « Je me souviens », portrait chinois, écriture automatique…
- **Exercice long** : 33 consignes à filtrer par thème (personnage, univers ou intrigue) et par forme (dialogue, action, description, mixte).
- **Session sur mesure** : ajoutez, supprimez et réordonnez les exercices avec les flèches. « Autre consigne » relance le tirage.
- **Minuteur** : 2, 10 ou 30 minutes selon l'exercice, avec pause et signal sonore à la fin.
- **Proposer une idée** : échauffement (par catégorie), exercice long (par thème et forme), mot pour l'inspiration (rare ou courant, avec vérification des doublons sur le site) ou idée générale. Le formulaire ouvre une issue GitHub pré-remplie. Rien n'est stocké sur le site.
- **Sauvegarde automatique** : la session est gardée dans le navigateur (`localStorage`).
- **Responsive et accessible** : mise en page mobile, libellés de formulaire, focus visible au clavier, annonces pour les lecteurs d'écran.

<p>
  <img src="docs/apercu-mobile.png" alt="Composition de la session sur mobile" width="260">
  <img src="docs/apercu-mobile-session.png" alt="Consignes et minuteur sur mobile" width="260">
</p>

## Technologies

HTML, CSS (variables, imbrication) et JavaScript natif, sans framework ni dépendance. Les consignes sont dans des fichiers JSON chargés avec `fetch`.

## Structure

```
index.html          page et modèles de cartes (<template>)
script/main.js      tirage des consignes, session, minuteur, sauvegarde
style/style.css     mise en page et thème
data/
  words.json         mots rares
  common-words.json  mots de tous les jours
  oulipo.json        contraintes oulipiennes
  poetry.json        formes poétiques + règles de la poésie aléatoire
  warmups.json       autres échauffements
  fullex.json        exercices longs (label : thème, forme)
```

Pour ajouter une consigne, il suffit d'ajouter une entrée dans le fichier JSON correspondant.

## Ajouter une idée reçue

1. Une idée arrive sous forme d'issue, avec l'étiquette « idée d'exercice ».
2. Si elle vous plaît, ajoutez-lui l'étiquette **« à ajouter »**.
3. La GitHub Action `idee-vers-pr.yml` l'ajoute au bon fichier (`poetry.json`, `oulipo.json`, `warmups.json`, `fullex.json`, `words.json` ou `common-words.json`) et ouvre une pull request. Pour un mot, elle vérifie aussi l'orthographe avec le dictionnaire français Hunspell et le signale dans la PR.
4. Relisez la PR (vous pouvez y corriger la consigne), puis fusionnez-la : l'issue se ferme toute seule.

Si l'idée est mal remplie, si c'est un doublon ou si c'est une idée générale (qui ne correspond à aucun fichier), l'action laisse un commentaire sur l'issue pour expliquer pourquoi.

Une forme poétique proposée arrive avec ses champs détaillés vides (vers, pieds, rimes) : complétez-les dans la PR si besoin.

Il faut avoir coché une fois, dans *Settings → Actions → General*, la case « Allow GitHub Actions to create and approve pull requests ».

## Lancer le projet en local

Les consignes sont chargées avec `fetch`, qui ne fonctionne pas si on ouvre `index.html` en double-cliquant. Lancez un petit serveur, par exemple :

- dans VS Code, l'extension **Live Server** (clic droit sur `index.html` puis « Open with Live Server ») ;
- ou dans un terminal : `python -m http.server`, puis ouvrez <http://localhost:8000>.

## Sources

- Liste des contraintes : [Oulipo](https://www.oulipo.net/fr/une-liste-de-contraintes-oulipiennes)
- Icônes : [Material Symbols](https://fonts.google.com/icons)
- Polices : Meddon et Exo 2 ([Google Fonts](https://fonts.google.com/))

## Licence

[GNU GPL v3](LICENSE)
