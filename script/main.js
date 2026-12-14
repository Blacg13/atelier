// =============================================================
// Atelier d'écriture : compose une session d'exercices
// (inspiration, échauffement, exercice long), tire des consignes
// au hasard dans les fichiers JSON de data/ et chronomètre chaque exercice.
// =============================================================

const STORAGE_KEY = "atelier-session";

// Durées proposées pour le minuteur, en minutes
const DURATIONS = { inspiration: 2, "warm-up": 10, main: 30 };

const TYPE_LABELS = { inspiration: "Inspiration", "warm-up": "Échauffement", main: "Exercice long" };
const THEME_LABELS = { character: "personnage", lore: "univers", plot: "intrigue" };
const RHYME_NAMES = {
    AABB: "rimes plates (AABB)",
    ABAB: "rimes croisées (ABAB)",
    ABBA: "rimes embrassées (ABBA)",
    AAB: "tercets AAB",
    ABA: "tercets ABA",
    CDC: "tercets CDC",
};

// ---------- Éléments de la page ----------
const STEPS = document.querySelector("#steps");
const SESSION_LIST = document.querySelector("#session-list");
const STATUS = document.querySelector("#output-status");
const ADD_FORM = document.querySelector("#add-ex-form");
const RESET_BUTTON = document.querySelector("#reset-session");
const TIMER = document.querySelector("#timer");
const TIMER_DISPLAY = document.querySelector("#timer-display");
const TIMER_PAUSE = document.querySelector("#timer-pause");
const TIMER_STOP = document.querySelector("#timer-stop");

// ---------- Données ----------
const data = {};
let steps = [];

// ---------- Outils ----------
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function pickMany(list, count) {
    const copy = [...list];
    const result = [];
    while (result.length < count && copy.length) {
        result.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }
    return result;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- Sauvegarde dans le navigateur ----------
function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(steps));
}

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (Array.isArray(saved) && saved.length) return saved;
    } catch {
        // sauvegarde illisible : on repart d'une session par défaut
    }
    return defaultSession();
}

function defaultSession() {
    return [
        { id: newId(), type: "inspiration", options: { count: 5, kind: "rare" }, prompt: null },
        { id: newId(), type: "warm-up", options: { category: "po-fix" }, prompt: null },
        { id: newId(), type: "main", options: { theme: "", form: "" }, prompt: null },
    ];
}

// =============================================================
// Générateurs de consignes
// =============================================================
function inspirationPrompt({ count, kind }) {
    const source = kind === "common" ? data.commonWords : data.words;
    const words = pickMany(source, Math.min(Math.max(Number(count) || 5, 1), 12));
    return {
        title: kind === "common" ? "Mots aléatoires" : "Mots rares",
        text: "Utilisez ces mots comme point de départ, ou glissez-les tous dans votre texte :",
        words: words.map((w) => w.toLowerCase()),
    };
}

function warmUpPrompt(category) {
    switch (category) {
        case "po-fix": {
            const form = pick(data.poetry.slice(1));
            const details = [];
            if (form["nombre de vers"].length > 1) details.push(`Strophes : ${form["nombre de vers"].join(" + ")} vers`);
            else if (form["nombre de vers"].length === 1) details.push(`${form["nombre de vers"][0]} vers`);
            if (form["nombre de pieds"].length > 1) details.push(`Syllabes par vers : ${form["nombre de pieds"].join(", ")}`);
            else if (form["nombre de pieds"].length === 1) details.push(`Vers de ${form["nombre de pieds"][0]} syllabes`);
            if (form.rimes.length) details.push(`Rimes : ${form.rimes.join(" / ")}`);
            form.contrainte.forEach((c) => details.push(capitalize(c)));
            return {
                title: `Poésie à forme fixe : ${form.name}`,
                text: `Écrivez ${form.genre === "f" ? "une" : "un"} ${form.name} : ${form.forme}.`,
                details,
                example: form.exemple,
            };
        }
        case "oulipo": {
            const constraint = pick(data.oulipo);
            return {
                title: `Oulipo : ${constraint.name}`,
                text: constraint.description,
                example: constraint.exemple,
            };
        }
        case "po-al":
            return randomPoemPrompt();
        case "def": {
            const word = pick(data.words).toLowerCase();
            return {
                title: "Définition",
                text: `Inventez la définition du mot «\u00a0${word}\u00a0» sans ouvrir le dictionnaire. Donnez-lui une nature (nom, verbe...), un sens et un exemple d'emploi. Ensuite seulement, comparez avec la vraie définition !`,
            };
        }
        default: {
            const exercise = pick(data.warmups);
            return { title: capitalize(exercise.name), text: exercise.description, example: exercise.exemple };
        }
    }
}

// Poème aléatoire : nombre de vers, mètre et rimes tirés dans poetry.json[0]
function randomPoemPrompt() {
    const rules = data.poetry[0];
    const lines = pick(rules["nombre de vers"]);
    const feet = pick(rules["nombre de pieds"]);
    let rhymes;
    if (lines % 3 === 0 && Math.random() < 0.5) {
        rhymes = `en tercets, ${RHYME_NAMES[pick(rules["types de rimes impaires"])]}`;
    } else {
        rhymes = `en quatrains, ${RHYME_NAMES[pick(rules["types de rimes paires"])]}`;
        if (lines % 4 === 2) rhymes += ", avec un distique final à rimes plates";
    }
    const details = [`${lines} vers`, `Vers de ${feet} syllabes`, capitalize(rhymes)];
    let example = "";
    if (Math.random() < 0.5) {
        const name = pick(rules["contraintes oulipiennes"]);
        const constraint = data.oulipo.find((c) => c.name === name);
        if (constraint) {
            details.push(`Contrainte bonus : ${name}`);
            example = constraint.description;
        }
    }
    return {
        title: "Poésie aléatoire",
        text: `Écrivez un poème de ${lines} vers de ${feet} syllabes.`,
        details,
        example,
    };
}

function mainPrompt({ theme, form }) {
    let pool = data.fullex.filter(
        (ex) => (!theme || ex.label.includes(theme)) && (!form || ex.label.includes(form))
    );
    if (!pool.length) pool = data.fullex;
    const exercise = pick(pool);
    const [exTheme, exForm] = exercise.label;
    return {
        title: `${capitalize(exercise.name)} (${THEME_LABELS[exTheme] ?? exTheme}, ${exForm})`,
        text: exercise.description,
        example: exercise.exemple,
    };
}

function draw(step) {
    if (step.type === "inspiration") return inspirationPrompt(step.options);
    if (step.type === "warm-up") return warmUpPrompt(step.options.category);
    return mainPrompt(step.options);
}

// =============================================================
// Affichage des cartes de composition (#steps)
// =============================================================
function renderSteps() {
    STEPS.replaceChildren();
    steps.forEach((step, index) => {
        const card = document.querySelector(`#tpl-${step.type}`).content.firstElementChild.cloneNode(true);
        card.dataset.id = step.id;
        card.prepend(document.querySelector("#tpl-nav").content.firstElementChild.cloneNode(true));
        card.querySelector(".step-number").textContent = `${index + 1}. `;

        // titre unique pour les lecteurs d'écran
        const title = card.querySelector("h2");
        title.id = `step-title-${step.id}`;
        card.setAttribute("aria-labelledby", title.id);

        // radios : un groupe par carte
        card.querySelectorAll('input[type="radio"]').forEach((radio) => (radio.name = `kind-${step.id}`));

        // restaurer les options choisies
        const form = card.querySelector("form");
        Object.entries(step.options).forEach(([name, value]) => {
            if (name === "kind") {
                const radio = form.querySelector(`input[value="${value}"]`);
                if (radio) radio.checked = true;
            } else if (form.elements[name]) {
                form.elements[name].value = value;
            }
        });

        // désactiver les flèches inutiles
        card.querySelector('[data-action="up"]').disabled = index === 0;
        card.querySelector('[data-action="down"]').disabled = index === steps.length - 1;

        STEPS.append(card);
    });
}

function readOptions(step, form) {
    if (step.type === "inspiration") {
        return {
            count: Number(form.elements.count.value) || 5,
            kind: form.querySelector('input[type="radio"]:checked')?.value ?? "rare",
        };
    }
    if (step.type === "warm-up") return { category: form.elements.category.value };
    return { theme: form.elements.theme.value, form: form.elements.form.value };
}

// =============================================================
// Affichage de la session (#ex-output)
// =============================================================
function renderSession() {
    SESSION_LIST.replaceChildren();
    const drawn = steps.filter((s) => s.prompt).length;

    if (!steps.length) {
        STATUS.textContent = "Votre session est vide. Ajoutez un exercice pour commencer.";
    } else if (!drawn) {
        STATUS.textContent = "En cours d'inspiration... Choisissez vos exercices puis confirmez pour tirer une consigne.";
    } else {
        STATUS.textContent = `${drawn} consigne${drawn > 1 ? "s" : ""} sur ${steps.length} exercice${steps.length > 1 ? "s" : ""}.`;
    }

    steps.forEach((step, index) => {
        const item = document.createElement("li");
        item.className = "session-item";
        item.dataset.id = step.id;

        const type = document.createElement("p");
        type.className = "session-type";
        type.textContent = `${index + 1}. ${TYPE_LABELS[step.type]}`;
        item.append(type);

        if (!step.prompt) {
            const empty = document.createElement("p");
            empty.className = "session-empty";
            empty.textContent = "Pas encore de consigne.";
            item.append(empty);
            SESSION_LIST.append(item);
            return;
        }

        const { title, text, details, words, example } = step.prompt;
        const h3 = document.createElement("h3");
        h3.textContent = title;
        const p = document.createElement("p");
        p.textContent = text;
        item.append(h3, p);

        if (words?.length) {
            const list = document.createElement("ul");
            list.className = "words";
            words.forEach((w) => {
                const li = document.createElement("li");
                li.textContent = w;
                list.append(li);
            });
            item.append(list);
        }
        if (details?.length) {
            const list = document.createElement("ul");
            list.className = "details";
            details.forEach((d) => {
                const li = document.createElement("li");
                li.textContent = d;
                list.append(li);
            });
            item.append(list);
        }
        if (example) {
            const ex = document.createElement("p");
            ex.className = "example";
            ex.textContent = example;
            item.append(ex);
        }

        const actions = document.createElement("div");
        actions.className = "buttons";
        const timerButton = document.createElement("button");
        timerButton.type = "button";
        timerButton.dataset.action = "timer";
        timerButton.textContent = `minuteur ${DURATIONS[step.type]} min`;
        const redraw = document.createElement("button");
        redraw.type = "button";
        redraw.dataset.action = "redraw";
        redraw.className = "secondary";
        redraw.textContent = "autre consigne";
        actions.append(timerButton, redraw);
        item.append(actions);

        SESSION_LIST.append(item);
    });
}

function render() {
    renderSteps();
    renderSession();
    save();
}

// =============================================================
// Minuteur
// =============================================================
let timerEnd = 0;
let timerLeft = 0;
let timerInterval = null;

const formatTime = (ms) => {
    const total = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

function tick() {
    const left = timerEnd - Date.now();
    TIMER_DISPLAY.textContent = formatTime(left);
    document.title = `${formatTime(left)} · Atelier d'écriture`;
    if (left <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        TIMER_DISPLAY.textContent = "Temps écoulé !";
        TIMER_PAUSE.hidden = true;
        TIMER_STOP.textContent = "fermer";
        document.title = "Temps écoulé ! · Atelier d'écriture";
        STATUS.textContent = "Temps écoulé ! Posez votre plume.";
        beep();
    }
}

function startTimer(minutes) {
    clearInterval(timerInterval);
    timerEnd = Date.now() + minutes * 60 * 1000;
    TIMER.hidden = false;
    TIMER_PAUSE.hidden = false;
    TIMER_PAUSE.textContent = "pause";
    TIMER_STOP.textContent = "arrêter";
    tick();
    timerInterval = setInterval(tick, 250);
}

function togglePause() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
        timerLeft = timerEnd - Date.now();
        TIMER_PAUSE.textContent = "reprendre";
    } else {
        timerEnd = Date.now() + timerLeft;
        timerInterval = setInterval(tick, 250);
        TIMER_PAUSE.textContent = "pause";
    }
}

function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    TIMER.hidden = true;
    document.title = "Atelier d'écriture";
}

function beep() {
    try {
        const audio = new AudioContext();
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.frequency.value = 660;
        gain.gain.setValueAtTime(0.2, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1.2);
        osc.connect(gain).connect(audio.destination);
        osc.start();
        osc.stop(audio.currentTime + 1.2);
    } catch {
        // pas de son disponible : le message suffit
    }
}

// =============================================================
// Événements
// =============================================================
const findStep = (element) => steps.findIndex((s) => s.id === element.closest("[data-id]")?.dataset.id);

function focusStep(id, selector) {
    STEPS.querySelector(`[data-id="${id}"] ${selector}`)?.focus();
}

// Soumission d'une carte : on mémorise les options et on tire une consigne
STEPS.addEventListener("submit", (event) => {
    event.preventDefault();
    const index = findStep(event.target);
    if (index < 0) return;
    const step = steps[index];
    step.options = readOptions(step, event.target);
    step.prompt = draw(step);
    render();
    SESSION_LIST.querySelector(`[data-id="${step.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    focusStep(step.id, 'button[type="submit"]');
});

// Changement d'option : on le garde en mémoire sans tirer de consigne
STEPS.addEventListener("change", (event) => {
    const index = findStep(event.target);
    if (index < 0) return;
    steps[index].options = readOptions(steps[index], event.target.form);
    save();
});

STEPS.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const index = findStep(button);
    if (index < 0) return;
    const step = steps[index];

    switch (button.dataset.action) {
        case "up":
        case "down": {
            const target = button.dataset.action === "up" ? index - 1 : index + 1;
            if (target < 0 || target >= steps.length) return;
            [steps[index], steps[target]] = [steps[target], steps[index]];
            render();
            focusStep(step.id, `[data-action="${button.dataset.action}"]:not(:disabled), [data-action="remove"]`);
            break;
        }
        case "remove": {
            steps.splice(index, 1);
            render();
            const next = steps[Math.min(index, steps.length - 1)];
            if (next) focusStep(next.id, '[data-action="remove"]');
            else document.querySelector("#add-ex-type").focus();
            break;
        }
        case "random": {
            const select = button.form.elements.category;
            select.value = pick([...select.options]).value;
            step.options = readOptions(step, button.form);
            step.prompt = draw(step);
            render();
            focusStep(step.id, '[data-action="random"]');
            break;
        }
    }
});

SESSION_LIST.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const index = findStep(button);
    if (index < 0) return;
    const step = steps[index];
    if (button.dataset.action === "timer") {
        startTimer(DURATIONS[step.type]);
        TIMER_PAUSE.focus();
    } else if (button.dataset.action === "redraw") {
        step.prompt = draw(step);
        render();
        SESSION_LIST.querySelector(`[data-id="${step.id}"] [data-action="redraw"]`)?.focus();
    }
});

ADD_FORM.addEventListener("submit", (event) => {
    event.preventDefault();
    const type = ADD_FORM.elements["add-ex-type"].value;
    const options =
        type === "inspiration" ? { count: 5, kind: "rare" } : type === "warm-up" ? { category: "po-fix" } : { theme: "", form: "" };
    const step = { id: newId(), type, options, prompt: null };
    steps.push(step);
    render();
    STEPS.querySelector(`[data-id="${step.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    focusStep(step.id, "select, input");
});

RESET_BUTTON.addEventListener("click", () => {
    if (!confirm("Effacer la session et repartir des trois exercices de départ ?")) return;
    steps = defaultSession();
    stopTimer();
    render();
});

// Proposer une idée : rien n'est stocké ici, on ouvre une issue GitHub pré-remplie
// (modèle .github/ISSUE_TEMPLATE/idee-exercice.yml) que la personne relit et envoie elle-même.
// Quand l'idée est acceptée (étiquette « à ajouter »), une GitHub Action ouvre une PR qui l'ajoute au JSON.
const IDEA_FORM = document.querySelector("#idea-form");
const IDEA_GROUPS = IDEA_FORM.querySelectorAll(".idea-group");
const IDEA_NAME_LABEL = IDEA_FORM.querySelector("#idea-name-label");
const IDEA_TEXT_LABEL = IDEA_FORM.querySelector("#idea-text-label");
const IDEA_ERROR = IDEA_FORM.querySelector("#idea-error");
const ISSUE_URL = "https://github.com/Blacg13/atelier/issues/new";
// Un mot : des lettres, avec éventuellement un trait d'union ou une apostrophe à l'intérieur
const WORD_PATTERN = /^\p{L}+(?:['’-]\p{L}+)*$/u;

const normalizeWord = (word) => word.normalize("NFC").trim().toLowerCase().replace(/’/g, "'");

// Affiche seulement les champs utiles au type choisi
function updateIdeaFields() {
    const type = IDEA_FORM.elements["idea-type"].value;
    IDEA_GROUPS.forEach((group) => {
        group.hidden = !group.dataset.for.split("|").includes(type);
    });
    const isWord = type === "inspiration";
    IDEA_NAME_LABEL.textContent = isWord ? "Mot" : "Titre";
    IDEA_FORM.elements["idea-name"].maxLength = isWord ? 40 : 80;
    IDEA_FORM.elements["idea-text"].required = !isWord;
    IDEA_TEXT_LABEL.textContent = type === "idée générale" ? "Votre idée" : "Consigne";
    IDEA_ERROR.textContent = "";
}
IDEA_FORM.elements["idea-type"].addEventListener("change", updateIdeaFields);
IDEA_FORM.elements["idea-name"].addEventListener("input", () => (IDEA_ERROR.textContent = ""));
updateIdeaFields();

// Vérifie un mot proposé : forme et doublon dans les deux listes déjà chargées
function checkWord(word) {
    if (!WORD_PATTERN.test(word)) return "Proposez un seul mot, sans chiffres ni espaces (le trait d'union et l'apostrophe sont acceptés).";
    if (!data.words || !data.commonWords) return "";
    const wanted = normalizeWord(word);
    const found = [...data.words, ...data.commonWords].find((w) => normalizeWord(w) === wanted);
    return found ? `« ${found} » fait déjà partie de la liste. Merci quand même !` : "";
}

IDEA_FORM.addEventListener("submit", (event) => {
    event.preventDefault();
    const field = (name) => IDEA_FORM.elements[name].value.trim();
    const type = field("idea-type");
    const isWord = type === "inspiration";

    if (isWord) {
        const problem = checkWord(field("idea-name"));
        if (problem) {
            IDEA_ERROR.textContent = problem;
            IDEA_FORM.elements["idea-name"].focus();
            return;
        }
    }

    const categories = { "échauffement": field("idea-category"), inspiration: field("idea-word-kind") };
    const params = new URLSearchParams({
        template: "idee-exercice.yml",
        title: `[Idée] ${isWord ? "mot : " : ""}${field("idea-name")}`,
        type,
        categorie: categories[type] ?? "",
        theme: type === "exercice long" ? field("idea-theme") : "",
        forme: type === "exercice long" ? field("idea-form-type") : "",
        titre: field("idea-name"),
        consigne: isWord ? "" : field("idea-text"),
        exemple: type === "échauffement" || type === "exercice long" ? field("idea-example") : "",
    });
    window.open(`${ISSUE_URL}?${params}`, "_blank", "noopener");
});

TIMER_PAUSE.addEventListener("click", togglePause);
TIMER_STOP.addEventListener("click", stopTimer);

// =============================================================
// Démarrage : chargement des fichiers JSON
// =============================================================
async function loadJson(name) {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(`${name}.json : ${response.status}`);
    return response.json();
}

async function init() {
    try {
        [data.words, data.commonWords, data.oulipo, data.poetry, data.fullex, data.warmups] = await Promise.all(
            ["words", "common-words", "oulipo", "poetry", "fullex", "warmups"].map(loadJson)
        );
    } catch (error) {
        console.error(error);
        STATUS.textContent =
            "Impossible de charger les consignes. Si vous avez ouvert le fichier directement, lancez plutôt un petit serveur local (par exemple l'extension Live Server de VS Code).";
        return;
    }
    steps = load();
    render();
}

init();
