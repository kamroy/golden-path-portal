// Golden Path Portal — portail self-service minimal.
// Voir docs/design-doc.md pour le contexte et docs/adr/0001 pour le choix
// de ne pas utiliser Backstage.

const express = require("express");
const fs = require("fs");
const path = require("path");
const ejs = require("ejs");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
const anthropic = new Anthropic(); // lit ANTHROPIC_API_KEY depuis l'environnement
const PORT = process.env.PORT || 4000;
const CATALOG_PATH = path.join(__dirname, "catalog.json");

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Tenants valides = ceux qui existent réellement dans multi-tenant-platform.
// En v2, ceci pourrait interroger l'API Kubernetes directement plutôt que
// d'être codé en dur.
const VALID_TENANTS = ["team-a", "team-b", "team-c"];

function readCatalog() {
  if (!fs.existsSync(CATALOG_PATH)) return [];
  return JSON.parse(fs.readFileSync(CATALOG_PATH, "utf-8"));
}

function writeCatalog(entries) {
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(entries, null, 2));
}

// --- Page d'accueil : catalogue des services enregistrés ---
app.get("/", (req, res) => {
  const services = readCatalog();
  res.render("index", { services });
});

// --- Formulaire de scaffolding ---
// --- Suggestion IA des paramètres à partir d'une description libre ---
// Ne génère JAMAIS de fichier — propose seulement des valeurs qui
// pré-remplissent le formulaire existant. Voir ADR-0002.
app.post("/new/suggest", async (req, res) => {
  const description = (req.body.description || "").trim();
  if (!description) {
    return res.status(400).json({ error: "Description vide." });
  }

  const systemPrompt = `Tu aides à pré-remplir un formulaire de scaffolding de service Kubernetes.
Tenants disponibles : ${VALID_TENANTS.join(", ")}.
À partir de la description en langage naturel du développeur, propose :
- serviceName : kebab-case, lettres minuscules/chiffres/tirets, commence par une lettre, 3-30 caractères
- tenant : un des tenants disponibles (choisis le plus plausible, sans autre info choisis "team-a")
- port : un port raisonnable (3000 par défaut si rien n'est précisé)
- replicas : 2 par défaut ; 1 si le service est décrit comme un outil interne/faible criticité ; 3+ si "haute disponibilité" ou "fort trafic" est mentionné
- rationale : une phrase courte expliquant tes choix

Réponds UNIQUEMENT avec un objet JSON valide, sans texte avant/après, au format exact :
{"serviceName": "...", "tenant": "...", "port": 0, "replicas": 0, "rationale": "..."}`;

  try {
    const response = await anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
      max_tokens: 300,
      system: systemPrompt,
      messages: [{ role: "user", content: description }],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock) {
      return res.status(502).json({ error: "Réponse du modèle vide." });
    }

    let suggestion;
    try {
      suggestion = JSON.parse(textBlock.text);
    } catch {
      return res.status(502).json({
        error: "Le modèle n'a pas renvoyé un JSON valide.",
        raw: textBlock.text,
      });
    }

    // Le modèle ne fait que suggérer — la validation stricte reste dans
    // POST /new au moment de la génération réelle (voir ADR-0002).
    res.json(suggestion);
  } catch (err) {
    console.error("Erreur suggestion IA:", err);
    res.status(502).json({ error: `Erreur du modèle : ${err.message}` });
  }
});

app.get("/new", (req, res) => {
  res.render("new", { tenants: VALID_TENANTS, error: null });
});

app.post("/new", async (req, res) => {
  const { serviceName, tenant, port, replicas } = req.body;

  // Validation minimale mais réelle : golden path ne veut pas dire
  // "aucun garde-fou", juste "garde-fous invisibles quand tout va bien".
  const nameValid = /^[a-z][a-z0-9-]{2,30}$/.test(serviceName || "");
  const portNum = parseInt(port, 10);
  const replicasNum = parseInt(replicas, 10) || 2;

  if (!nameValid) {
    return res.render("new", {
      tenants: VALID_TENANTS,
      error:
        "Nom de service invalide : lettres minuscules, chiffres, tirets uniquement (3-30 caractères), doit commencer par une lettre.",
    });
  }
  if (!VALID_TENANTS.includes(tenant)) {
    return res.render("new", {
      tenants: VALID_TENANTS,
      error: "Tenant invalide.",
    });
  }
  if (!portNum || portNum < 1 || portNum > 65535) {
    return res.render("new", {
      tenants: VALID_TENANTS,
      error: "Port invalide.",
    });
  }

  const catalog = readCatalog();
  if (catalog.some((s) => s.serviceName === serviceName)) {
    return res.render("new", {
      tenants: VALID_TENANTS,
      error: `Le service "${serviceName}" existe déjà dans le catalogue.`,
    });
  }

  const templateVars = {
    serviceName,
    tenant,
    port: portNum,
    replicas: replicasNum,
    image: `${serviceName}:latest`,
  };

  const outDir = path.join(__dirname, "generated", serviceName);
  fs.mkdirSync(outDir, { recursive: true });

  const renders = [
    ["k8s-manifests.yaml", "api-service/k8s-manifests.yaml.ejs"],
    ["Dockerfile", "api-service/Dockerfile.ejs"],
    [".github-workflow.yaml", "api-service/ci-pipeline.yaml.ejs"],
  ];

  for (const [outFile, templateFile] of renders) {
    const templatePath = path.join(__dirname, "templates", templateFile);
    const content = await ejs.renderFile(templatePath, templateVars);
    fs.writeFileSync(path.join(outDir, outFile), content);
  }

  // Enregistrement dans le catalogue
  catalog.push({
    serviceName,
    tenant,
    port: portNum,
    replicas: replicasNum,
    createdAt: new Date().toISOString(),
    status: "scaffolded", // devient "deployed" une fois le commit poussé et ArgoCD synchronisé
  });
  writeCatalog(catalog);

  res.render("success", { serviceName, tenant, outDir: `generated/${serviceName}` });
});

app.listen(PORT, () => {
  console.log(`Golden Path Portal démarré sur http://localhost:${PORT}`);
});
