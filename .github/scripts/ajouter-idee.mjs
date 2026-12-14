// Ajoute au bon fichier JSON une idée envoyée avec le modèle d'issue « Idée d'exercice ».
// Lancé par .github/workflows/idee-vers-pr.yml quand l'étiquette « à ajouter » est posée sur l'issue.
// Le texte de l'issue n'est jamais exécuté : il est lu comme une donnée (variable d'environnement ISSUE_BODY).
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";

const THEMES = { personnage: "character", univers: "lore", intrigue: "plot" };
const FORMES = ["dialogue", "action", "description", "mixte"];
const FICHIERS = {
    oulipo: "data/oulipo.json",
    autre: "data/warmups.json",
    "po-fix": "data/poetry.json",
    long: "data/fullex.json",
    "mot rare": "data/words.json",
    "mot courant": "data/common-words.json",
};
const MOT = /^\p{L}+(?:['’-]\p{L}+)*$/u;
const normaliser = (mot) => mot.normalize("NFC").trim().toLowerCase().replace(/’/g, "'");
const CATEGORIES = { "poésie à forme fixe": "po-fix", oulipo: "oulipo", "autres exercices": "autre" };

// Ramène le type et la catégorie de l'issue à une clé de FICHIERS
// (« oulipo », « autre » et « long » seuls restent acceptés pour les premières issues)
export function cle(champs) {
    const type = (champs.type ?? "").toLowerCase().trim();
    if (type === "idée générale") {
        throw new Error("c'est une idée générale. Elle ne correspond à aucun fichier JSON et ne peut pas être ajoutée automatiquement. Discutons-en dans cette issue");
    }
    if (type === "exercice long" || type === "long") return "long";
    if (type === "inspiration") {
        const sorte = (champs["catégorie"] ?? "").toLowerCase().trim();
        if (sorte !== "mot rare" && sorte !== "mot courant") throw new Error("Pour un mot, la catégorie doit être « mot rare » ou « mot courant ».");
        return sorte;
    }
    if (type === "échauffement") {
        const categorie = CATEGORIES[(champs["catégorie"] ?? "").toLowerCase().trim()];
        if (!categorie) throw new Error("Catégorie d'échauffement inconnue. Attendu : poésie à forme fixe, oulipo ou autres exercices.");
        return categorie;
    }
    if (FICHIERS[type]) return type;
    throw new Error(`Type inconnu : « ${champs.type ?? ""} ». Attendu : échauffement, exercice long, inspiration ou idée générale.`);
}

function sortie(nom, valeur) {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${nom}<<FIN_${nom}\n${valeur}\nFIN_${nom}\n`);
}

function echec(message) {
    sortie("erreur", message);
    console.error(message);
    process.exit(1);
}

// « ### Libellé » suivi de la valeur : c'est ainsi que GitHub écrit une issue créée avec un formulaire
export function lireFormulaire(texte) {
    const champs = {};
    const morceaux = texte.replace(/\r/g, "").split(/^### +(.+)$/m);
    for (let i = 1; i < morceaux.length; i += 2) {
        const valeur = morceaux[i + 1].trim();
        champs[morceaux[i].trim().toLowerCase()] = valeur === "_No response_" ? "" : valeur;
    }
    return champs;
}

export function construireEntree(champs, donnees) {
    const type = cle(champs);
    const titre = (champs.titre ?? "").replace(/\s+/g, " ").trim();

    if (type === "mot rare" || type === "mot courant") {
        const mot = titre.normalize("NFC");
        if (!MOT.test(mot) || mot.length > 40) throw new Error(`« ${titre} » n'est pas un mot valide (un seul mot, sans chiffres ni espaces).`);
        // doublons : on regarde dans les deux listes, rares et courants
        const toutes = [...donnees, ...JSON.parse(readFileSync(type === "mot rare" ? FICHIERS["mot courant"] : FICHIERS["mot rare"], "utf8"))];
        const deja = toutes.find((m) => normaliser(m) === normaliser(mot));
        if (deja) throw new Error(`« ${deja} » fait déjà partie de la liste.`);
        // même casse que la liste : majuscule pour les mots rares, minuscule pour les mots courants
        const entree = type === "mot rare" ? mot.charAt(0).toUpperCase() + mot.slice(1).toLowerCase() : mot.toLowerCase();
        return { fichier: FICHIERS[type], entree, mot: entree };
    }
    const consigne = (champs.consigne ?? "").trim();
    const exemple = (champs.exemple ?? "").trim();

    if (!titre || titre.length > 80) throw new Error("Le titre doit faire entre 1 et 80 caractères.");
    if (!consigne || consigne.length > 1500) throw new Error("La consigne doit faire entre 1 et 1500 caractères.");
    if (exemple.length > 800) throw new Error("L'exemple doit faire au plus 800 caractères.");

    const nom = titre.charAt(0).toLowerCase() + titre.slice(1);
    if (donnees.some((e) => (e.name ?? "").toLowerCase() === nom.toLowerCase())) {
        throw new Error(`Une consigne nommée « ${nom} » existe déjà.`);
    }

    if (type === "long") {
        const theme = THEMES[(champs["thème"] ?? "").toLowerCase()];
        const forme = (champs.forme ?? "").toLowerCase();
        if (!theme) throw new Error("Thème inconnu. Attendu : personnage, univers ou intrigue.");
        if (!FORMES.includes(forme)) throw new Error("Forme inconnue. Attendu : dialogue, action, description ou mixte.");
        const id = Math.max(0, ...donnees.map((e) => Number(e.id) || 0)) + 1;
        const entree = { id: String(id), name: nom, description: consigne, label: [theme, forme] };
        if (exemple) entree.exemple = exemple;
        return { fichier: FICHIERS[type], entree };
    }
    if (type === "po-fix") {
        // Les champs détaillés (vers, pieds, rimes) sont à compléter dans la PR si besoin
        const entree = { name: nom, forme: consigne, "nombre de vers": [], "nombre de pieds": [], rimes: [], contrainte: [], genre: "m" };
        if (exemple) entree.exemple = exemple;
        return { fichier: FICHIERS[type], entree };
    }
    const entree = { name: nom, description: consigne };
    if (type === "oulipo" || exemple) entree.exemple = exemple;
    return { fichier: FICHIERS[type], entree };
}

// Garde l'indentation et la fin de fichier d'origine pour que la PR ne montre que l'ajout
export function ajouter(fichier, entree) {
    const brut = readFileSync(fichier, "utf8");
    if (typeof entree === "string") return writeFileSync(fichier, ajouterMot(brut, entree));
    const indentation = (brut.match(/\n( +)/) ?? [, "    "])[1].length;
    const donnees = JSON.parse(brut);
    donnees.push(entree);
    writeFileSync(fichier, JSON.stringify(donnees, null, indentation) + (brut.endsWith("\n") ? "\n" : ""));
}

// Ajoute un mot à la fin d'une liste sans toucher au reste du fichier :
// words.json (10 mots par ligne, fins de ligne Windows) ou common-words.json (une seule ligne)
export function ajouterMot(brut, mot) {
    const fin = brut.lastIndexOf("]");
    const avant = brut.slice(0, fin).replace(/\s+$/, "");
    const apres = brut.slice(avant.length, fin) + brut.slice(fin);
    const json = JSON.stringify(mot);
    if (!/\n/.test(avant)) return `${avant}, ${json}${apres}`;
    const eol = brut.includes("\r\n") ? "\r\n" : "\n";
    const derniereLigne = avant.slice(avant.lastIndexOf("\n") + 1);
    const motsSurLaLigne = (derniereLigne.match(/"(?:[^"\\]|\\.)*"/g) ?? []).length;
    const indentation = derniereLigne.match(/^\s*/)[0];
    return motsSurLaLigne >= 10 ? `${avant},${eol}${indentation}${json}${apres}` : `${avant}, ${json}${apres}`;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const champs = lireFormulaire(process.env.ISSUE_BODY ?? "");
    let resultat;
    try {
        const existantes = JSON.parse(readFileSync(FICHIERS[cle(champs)], "utf8"));
        resultat = construireEntree(champs, existantes);
    } catch (erreur) {
        echec(erreur.message);
    }
    ajouter(resultat.fichier, resultat.entree);
    sortie("fichier", resultat.fichier);
    sortie("titre", resultat.mot ? `mot « ${resultat.mot} »` : resultat.entree.name);
    if (resultat.mot) sortie("mot", resultat.mot);
    console.log(`Ajouté à ${resultat.fichier} :`, resultat.entree);
}
