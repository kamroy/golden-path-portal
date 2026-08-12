// Golden Path Portal — portail self-service minimal.
// Voir docs/design-doc.md pour le contexte et docs/adr/0001 pour le choix
// de ne pas utiliser Backstage.

const express = require("express");
const fs = require("fs");
const path = require("path");
const ejs = require("ejs");

const app = express();
const PORT = process.env.PORT || 4000;
const CATALOG_PATH = path.join(__dirname, "catalog.json");

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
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
