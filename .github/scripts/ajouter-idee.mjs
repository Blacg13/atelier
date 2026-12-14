// Ajoute au bon fichier JSON une idée envoyée avec le modèle d'issue « Idée d'exercice ».
// Lancé par .github/workflows/idee-vers-pr.yml quand l'étiquette « à ajouter » est posée sur l'issue.
// Le texte de l'issue n'est jamais exécuté : il est lu comme une donnée (variable d'environnement ISSUE_BODY).
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";

const THEMES = { personnage: "character", univers: "lore", intrigue: "plot" };
const FORMES = ["dialogue", "action", "description", "mixte"];
const FICHIERS = { oulipo: "data/oulipo.json", autre: "data/warmups.json", long: "data/fullex.json" };

function sortie(cle, valeur) {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${cle}<<FIN_${cle}\n${valeur}\nFIN_${cle}\n`);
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
    const type = (champs.type ?? "").toLowerCase();
    const titre = (champs.titre ?? "").replace(/\s+/g, " ").trim();
    const consigne = (champs.consigne ?? "").trim();
    const exemple = (champs.exemple ?? "").trim();

    if (!FICHIERS[type]) throw new Error(`Type inconnu : « ${champs.type ?? ""} ». Attendu : oulipo, autre ou long.`);
    if (!titre || titre.length > 80) throw new Error("Le titre doit faire entre 1 et 80 caractères.");
    if (!consigne || consigne.length > 1500) throw new Error("La consigne doit faire entre 1 et 1500 caractères.");
    if (exemple.length > 800) throw new Error("L'exemple doit faire au plus 800 caractères.");

    const nom = titre.charAt(0).toLowerCase() + titre.slice(1);
    if (donnees.some((e) => e.name.toLowerCase() === nom.toLowerCase())) {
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
    const entree = { name: nom, description: consigne };
    if (type === "oulipo" || exemple) entree.exemple = exemple;
    return { fichier: FICHIERS[type], entree };
}

// Garde l'indentation et la fin de fichier d'origine pour que la PR ne montre que l'ajout
export function ajouter(fichier, entree) {
    const brut = readFileSync(fichier, "utf8");
    const indentation = (brut.match(/\n( +)/) ?? [, "    "])[1].length;
    const donnees = JSON.parse(brut);
    donnees.push(entree);
    writeFileSync(fichier, JSON.stringify(donnees, null, indentation) + (brut.endsWith("\n") ? "\n" : ""));
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const champs = lireFormulaire(process.env.ISSUE_BODY ?? "");
    let resultat;
    try {
        const type = (champs.type ?? "").toLowerCase();
        const existantes = FICHIERS[type] ? JSON.parse(readFileSync(FICHIERS[type], "utf8")) : [];
        resultat = construireEntree(champs, existantes);
    } catch (erreur) {
        echec(erreur.message);
    }
    ajouter(resultat.fichier, resultat.entree);
    sortie("fichier", resultat.fichier);
    sortie("titre", resultat.entree.name);
    console.log(`Ajouté à ${resultat.fichier} :`, resultat.entree);
}
