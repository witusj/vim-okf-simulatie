import React, { useState, useMemo, useRef } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, RadialBarChart, RadialBar,
} from "recharts";
import {
  Database, Network, BookOpen, Bot, FileBarChart, Layers,
  ChevronRight, Play, AlertTriangle, ShieldAlert, CheckCircle2,
  Loader2, ArrowRight, FileText, Cpu, Hospital, RotateCcw,
} from "lucide-react";

/* ============================================================
   Ziekenhuis St. Machteld (fictief) — VIM-triage & rapportage
   Data Lake  →  Semantische laag / Ontologie  →  OKF  →  Agent
   ============================================================ */

const C = {
  paper: "#E9EDEB",
  card: "#FFFFFF",
  ink: "#0B2A28",
  petrol: "#0E3B39",
  petrolSoft: "#16524E",
  line: "#D2DAD7",
  muted: "#5C6B67",
  mutedSoft: "#8A9793",
  agent: "#6D4AFF",     // enige bold accent: de AI-agent
  agentSoft: "#EFEBFF",
  sac1: "#B23A2E",
  sac2: "#D97A28",
  sac3: "#D0A400",
  sac4: "#2E8B72",
};

const SAC = {
  1: { label: "SAC 1 · Calamiteit", color: C.sac1, note: "Overlijden of ernstige blijvende schade" },
  2: { label: "SAC 2 · Ernstig", color: C.sac2, note: "Matige/tijdelijke schade of hoog risico" },
  3: { label: "SAC 3 · Matig", color: C.sac3, note: "Geringe schade" },
  4: { label: "SAC 4 · Gering", color: C.sac4, note: "Bijna-incident / geen schade" },
};

const CAT = {
  Medicatie: "Medicatie", Val: "Val", Decubitus: "Decubitus", Agressie: "Agressie",
  MedischHulpmiddel: "Medisch hulpmiddel", Transfusie: "Transfusie",
  IdentificatieVerwisseling: "Identificatie / verwisseling",
  OverdrachtCommunicatie: "Overdracht / communicatie", Infectie: "Infectie",
  Diagnostiek: "Diagnostiek", Documentatie: "Documentatie", Overig: "Overig",
};

const PRISMA = {
  T: "Technisch (T)", O: "Organisatorisch (O)", H: "Menselijk (H)",
  PRF: "Patiëntgerelateerd (PRF)", X: "Onclassificeerbaar (X)",
};

/* ---------- Data lake: ruwe VIM-meldingen (vrije tekst) ---------- */
const INCIDENTS = [
  { id: "VIM-2026-0412", datum: "2026-06-03", afdeling: "IC", melder: "IC-verpleegkundige",
    tekst: "Patiënt kreeg tweemaal een dosis nadroparine 5700 IE binnen het uur. Dubbele aftekening niet zichtbaar in EPD, wisseling van dienst. Patiënt vertoonde nadien lichte hematoomvorming, arts geïnformeerd, extra controle stolling ingezet." },
  { id: "VIM-2026-0418", datum: "2026-06-03", afdeling: "Geriatrie", melder: "Verpleegkundige",
    tekst: "Mevrouw wilde zelfstandig naar het toilet, bel niet gebruikt. Gevonden op de grond naast het bed. Klaagt over pijn heup, röntgen bevestigt heupfractuur. Bed stond hoog, remmen niet gecontroleerd." },
  { id: "VIM-2026-0421", datum: "2026-06-04", afdeling: "Interne", melder: "Laborant",
    tekst: "Twee buisjes bloed binnengekomen met sticker van verkeerde patiënt. Bij inscannen kwam ID-mismatch naar voren, analyse gestopt vóór uitgifte. Geen uitslag verstrekt. Nieuwe afname aangevraagd." },
  { id: "VIM-2026-0430", datum: "2026-06-05", afdeling: "Cardiologie", melder: "Verpleegkundige",
    tekst: "Infuuspomp gaf geen occlusie-alarm, batterij bleek leeg en netvoeding niet aangesloten. Antibiotica liep 3 uur niet door. Geen directe schade, arts akkoord met inhalen dosis." },
  { id: "VIM-2026-0435", datum: "2026-06-06", afdeling: "Interne", melder: "Wondverpleegkundige",
    tekst: "Tijdens opname decubitus categorie 3 ontstaan op de hiel. Wisselligging niet consequent uitgevoerd volgens protocol, geen antidecubitusmatras aangevraagd bij opname." },
  { id: "VIM-2026-0440", datum: "2026-06-07", afdeling: "SEH", melder: "SEH-verpleegkundige",
    tekst: "Verwarde patiënt sloeg tijdens fixatiepoging een collega tegen de arm. Collega heeft kneuzing, kort uit roulatie. Beveiliging ingeschakeld, de-escalatie te laat gestart." },
  { id: "VIM-2026-0447", datum: "2026-06-08", afdeling: "Chirurgie", melder: "Zaalarts",
    tekst: "Bekende penicilline-allergie niet meegenomen in mondelinge overdracht. Patiënt kreeg amoxicilline, ontwikkelde binnen 20 min anafylactische reactie. Adrenaline toegediend, opname IC. Allergie stond wél in oud dossier." },
  { id: "VIM-2026-0452", datum: "2026-06-09", afdeling: "OK", melder: "Anesthesiemedewerker",
    tekst: "Bloedproduct met afwijkend bloedgroeplabel klaargezet. Bij verplichte dubbelcheck aan bed viel de mismatch op, transfusie niet gestart. Product retour bloedbank." },
  { id: "VIM-2026-0458", datum: "2026-06-10", afdeling: "SEH", melder: "Radiodiagnostisch laborant",
    tekst: "Aanvraag röntgen linkerpols, patiënt had klachten rechts. Fout ontdekt bij positioneren, geen opname gemaakt van verkeerde zijde. Aanvraag gecorrigeerd." },
  { id: "VIM-2026-0463", datum: "2026-06-11", afdeling: "Apotheek", melder: "Apothekersassistent",
    tekst: "Voorschrift insuline met kommafout: 100 E i.p.v. 10 E. Onderschept bij medicatiebewaking vóór aflevering. Voorschrijver gebeld, dosering aangepast. Patiënt heeft niets ontvangen." },
  { id: "VIM-2026-0470", datum: "2026-06-12", afdeling: "Geriatrie", melder: "Verzorgende",
    tekst: "Bed in te hoge stand achtergelaten na verzorging. Patiënt gleed bij opstaan langs de rand naar beneden, opgevangen door familie. Geen letsel geconstateerd." },
  { id: "VIM-2026-0478", datum: "2026-06-13", afdeling: "Chirurgie", melder: "Zaalarts",
    tekst: "Postoperatieve wondinfectie na darmresectie, kweek positief. Perioperatieve antibioticaprofylaxe volgens dossier te laat toegediend. Patiënt langere opname, IV-antibiotica gestart." },
  { id: "VIM-2026-0485", datum: "2026-06-14", afdeling: "IC", melder: "Intensivist",
    tekst: "Beademingsinstelling na overplaatsing niet gecontroleerd, verkeerde tidal volume ingesteld. Patiënt raakte respiratoir gedecompenseerd en is later overleden. Directe melding aan raad van bestuur." },
  { id: "VIM-2026-0491", datum: "2026-06-15", afdeling: "Cardiologie", melder: "Verpleegkundige",
    tekst: "Bekende jodiumallergie niet geregistreerd in EPD bij opname. Ontdekt vóór contrastonderzoek door navraag familie, onderzoek uitgesteld. Geen toediening geweest." },
  { id: "VIM-2026-0496", datum: "2026-06-16", afdeling: "Kindergeneeskunde", melder: "Kinderverpleegkundige",
    tekst: "Medicatie bedoeld voor orale toediening per abuis intraveneus gegeven aan kind. Direct gestopt, kinderarts en apotheker betrokken, kind onder observatie, milde reactie." },
];

/* ---------- OKF-bundel: knowledge atoms (Markdown + YAML) ---------- */
const OKF = {
  "dataset-vim-meldingen.md": {
    type: "Dataset", title: "VIM-meldingen (data lake)",
    description: "Ruwe, vrije-tekst incidentmeldingen zoals aangeleverd door melders.",
    resource: "s3://stmachteld-lake/vim/meldingen/", tags: ["vim", "data-lake", "ruw"],
    timestamp: "2026-06-16",
    body: `# Bron
Landingszone in het data lake met onbewerkte VIM-meldingen. Eén record per melding met vrije tekst, afdeling, melderrol en datum.

# Belangrijk
Meldingen zijn **niet** geclassificeerd. Structuur en betekenis komen uit de [semantische tabel](table-vim-incident.md).
Interpreteer nooit direct op ruwe tekst zonder de [triage-runbook](runbook-triage-vim.md).`,
  },
  "table-vim-incident.md": {
    type: "Table", title: "vim_incident (semantische laag)",
    description: "Gemodelleerde incidenttabel bovenop het lake, gekoppeld aan de VIM-ontologie.",
    resource: "warehouse.vim.incident", tags: ["semantisch", "ontologie"],
    timestamp: "2026-06-16",
    body: `# Kolommen
- \`incident_id\` — unieke sleutel
- \`categorie\` — zie [incidentcategorie](taxonomy-incidentcategorie.md)
- \`uitkomst\` — bijna-incident … overlijden
- \`gevolg\` (1–5) en \`kans\` (1–5) → [SAC](metric-severity-assessment-code.md)
- \`basisoorzaak\` — zie [PRISMA-classificatie](taxonomy-prisma-basisoorzaak.md)
- \`afdeling\`, \`vervolgacties\`, \`igj_melding\`

# Ontologie
Elke rij is een instantie van klasse \`Incident\` uit [vim-ontologie](ontology-vim-kern.md).`,
  },
  "ontology-vim-kern.md": {
    type: "Ontology", title: "VIM-ontologie (kern)",
    description: "Klassen en relaties waarmee een incident betekenis krijgt.",
    resource: "warehouse.vim.ontology", tags: ["ontologie", "owl"],
    timestamp: "2026-06-16",
    body: `# Klassen
- \`Incident\` — kerngebeurtenis
- \`Categorie\` → [taxonomie](taxonomy-incidentcategorie.md)
- \`Uitkomst\`, \`Ernstniveau (SAC)\` → [metric](metric-severity-assessment-code.md)
- \`Basisoorzaak\` → [PRISMA](taxonomy-prisma-basisoorzaak.md)
- \`Afdeling\`, \`Vervolgactie\`, \`Betrokkene\`

# Relaties (object properties)
- Incident **heeftCategorie** Categorie
- Incident **heeftErnst** Ernstniveau
- Incident **vondPlaatsOp** Afdeling
- Incident **heeftBasisoorzaak** Basisoorzaak
- Incident **vereistVervolgactie** Vervolgactie`,
  },
  "taxonomy-incidentcategorie.md": {
    type: "Taxonomy", title: "Incidentcategorieën",
    description: "Gecontroleerde lijst van VIM-categorieën.",
    resource: "warehouse.vim.dim_categorie", tags: ["taxonomie"],
    timestamp: "2026-06-16",
    body: `# Waarden
Medicatie · Val · Decubitus · Agressie · Medisch hulpmiddel · Transfusie ·
Identificatie/verwisseling · Overdracht/communicatie · Infectie · Diagnostiek ·
Documentatie · Overig

Kies precies één primaire categorie per incident.`,
  },
  "metric-severity-assessment-code.md": {
    type: "Metric", title: "Severity Assessment Code (SAC)",
    description: "Risicoprioriteit uit gevolg × kans, bepaalt de vervolgroute.",
    resource: "warehouse.vim.metric_sac", tags: ["metric", "risico"],
    timestamp: "2026-06-16",
    body: `# Definitie
Bepaal \`gevolg\` (1–5) en \`kans\` (1–5). De hoogste ernst wint:
- **SAC 1** — overlijden of ernstige blijvende schade → **calamiteit**, volg [IGJ-runbook](runbook-calamiteit-igj.md)
- **SAC 2** — matige/tijdelijke schade óf hoog risico → PRISMA-analyse + VIM-commissie
- **SAC 3** — geringe schade → bespreken in VIM-commissie
- **SAC 4** — bijna-incident / geen schade → registreren, trend bewaken

Een onderschept bijna-incident met hoog potentieel gevolg krijgt minimaal SAC 2.`,
  },
  "taxonomy-prisma-basisoorzaak.md": {
    type: "Taxonomy", title: "PRISMA / Eindhoven-basisoorzaken",
    description: "Hoofdcategorieën voor basisoorzaakclassificatie.",
    resource: "warehouse.vim.dim_basisoorzaak", tags: ["prisma", "oorzaak"],
    timestamp: "2026-06-16",
    body: `# Hoofdcategorieën
- **T — Technisch**: apparatuur, ontwerp, materiaal
- **O — Organisatorisch**: protocollen, kennisoverdracht, prioriteiten, cultuur
- **H — Menselijk**: kennis-, regel- of vaardigheidsgebonden handelen
- **PRF — Patiëntgerelateerd**: factoren buiten beïnvloeding zorgteam
- **X — Onclassificeerbaar**

Kies de meest dominante basisoorzaak op basis van de melding.`,
  },
  "runbook-triage-vim.md": {
    type: "Runbook", title: "Triage-procedure VIM",
    description: "Stapsgewijze werkwijze die de triage-agent volgt.",
    resource: "confluence/kwaliteit/vim-triage", tags: ["runbook", "triage"],
    timestamp: "2026-06-16",
    body: `# Stappen
1. Lees de ruwe melding uit [dataset](dataset-vim-meldingen.md).
2. Bepaal **categorie** via [taxonomie](taxonomy-incidentcategorie.md).
3. Bepaal **uitkomst** (bijna-incident … overlijden).
4. Scoor **gevolg** en **kans**, leid **SAC** af via [metric](metric-severity-assessment-code.md).
5. Bepaal dominante **basisoorzaak** via [PRISMA](taxonomy-prisma-basisoorzaak.md).
6. Kies **vervolgacties**. Bij SAC 1 → altijd [IGJ-runbook](runbook-calamiteit-igj.md).
7. Leg een korte, navolgbare motivering vast.`,
  },
  "runbook-calamiteit-igj.md": {
    type: "Runbook", title: "Escalatie calamiteit naar IGJ",
    description: "Wat te doen bij een vermoedelijke calamiteit (SAC 1).",
    resource: "confluence/kwaliteit/igj-melding", tags: ["runbook", "igj", "calamiteit"],
    timestamp: "2026-06-16",
    body: `# Regel
Een calamiteit wordt binnen **3 werkdagen** gemeld bij de IGJ en onderzocht met PRISMA of SIRE.
Zet \`igj_melding = true\`, informeer raad van bestuur en de klachten-/kwaliteitsfunctionaris.
Alleen incidenten met SAC 1 (overlijden of ernstige blijvende schade) volgen dit pad.`,
  },
  "metric-calamiteitenratio.md": {
    type: "Metric", title: "Calamiteitenratio",
    description: "Aandeel SAC 1-incidenten binnen het totaal, voor het bestuursrapport.",
    resource: "warehouse.vim.metric_calamiteit", tags: ["metric", "rapportage"],
    timestamp: "2026-06-16",
    body: `# Definitie
\`calamiteitenratio = aantal SAC 1 / totaal aantal getriageerde meldingen\`.
Gebruikt in de [rapportagelaag]; hoge waarde vraagt bestuurlijke aandacht.`,
  },
};

/* ---------- Regelgebaseerde fallback (als API onbereikbaar is) ---------- */
function ruleBasedTriage(inc) {
  const t = inc.tekst.toLowerCase();
  let categorie = "Overig";
  if (/medicat|nadroparine|insuline|antibiot|amoxicill|dosis|toedien/.test(t)) categorie = "Medicatie";
  if (/gevallen|gevonden op de grond|gleed|val\b|toilet/.test(t)) categorie = "Val";
  if (/decubitus|wisselligging|matras/.test(t)) categorie = "Decubitus";
  if (/sloeg|agress|fixatie|verward/.test(t)) categorie = "Agressie";
  if (/pomp|apparat|batterij|occlusie/.test(t)) categorie = "MedischHulpmiddel";
  if (/bloedproduct|transfusie|bloedgroep/.test(t)) categorie = "Transfusie";
  if (/verkeerde patiënt|id-mismatch|sticker|label|verwissel/.test(t)) categorie = "IdentificatieVerwisseling";
  if (/overdracht|allergie niet meegenomen|mondeling/.test(t)) categorie = "OverdrachtCommunicatie";
  if (/infectie|wondinfectie|kweek/.test(t)) categorie = "Infectie";
  if (/röntgen|contrast|onderzoek|zijde/.test(t)) categorie = "Diagnostiek";
  if (/niet geregistreerd|epd|dossier/.test(t) && categorie === "Overig") categorie = "Documentatie";

  const overleden = /overleden/.test(t);
  const bijna = /gestopt|onderschept|niet gestart|geen opname|geen toediening|niets ontvangen|niet ontvangen|uitgesteld|opgevangen/.test(t);
  const schade = /fractuur|anafyla|hematoom|kneuzing|infectie|decubitus|reactie/.test(t);

  let uitkomst = "GeenSchade", gevolg = 2, kans = 3;
  if (overleden) { uitkomst = "Overlijden"; gevolg = 5; }
  else if (bijna) { uitkomst = "BijnaIncident"; gevolg = 3; }
  else if (/anafyla|heupfractuur|fractuur/.test(t)) { uitkomst = "TijdelijkeSchade"; gevolg = 4; }
  else if (schade) { uitkomst = "TijdelijkeSchade"; gevolg = 3; }
  else if (/geen letsel|geen schade|geen direct/.test(t)) { uitkomst = "GeenSchade"; gevolg = 1; }

  let sac = 4;
  if (gevolg >= 5) sac = 1;
  else if (gevolg === 4) sac = 2;
  else if (gevolg === 3) sac = bijna ? 2 : 3;
  else sac = 4;

  let basisoorzaak = "H";
  if (categorie === "MedischHulpmiddel") basisoorzaak = "T";
  if (/protocol|overdracht|profylaxe te laat|niet aangevraagd/.test(t)) basisoorzaak = "O";
  if (/verward|patiënt wilde|zelfstandig/.test(t)) basisoorzaak = "PRF";

  const vervolgacties = ["Registreren"];
  if (sac <= 3) vervolgacties.push("BesprekenVIMcommissie");
  if (sac <= 2) vervolgacties.push("PRISMAanalyse");
  if (sac === 1) vervolgacties.push("MeldenIGJ");

  return {
    categorie, uitkomst, gevolg, kans, sac, basisoorzaak,
    vervolgacties, igj_melding: sac === 1,
    rationale: "Regelgebaseerde fallback op basis van trefwoorden (API niet gebruikt).",
    okf_geraadpleegd: ["runbook-triage-vim.md", "metric-severity-assessment-code.md", "taxonomy-incidentcategorie.md"],
    _fallback: true,
  };
}

/* ---------- De AI-agent: leest OKF-bundel, triageert incident ---------- */
async function agentTriage(inc) {
  const okfContext = Object.entries(OKF)
    .filter(([k]) => ["runbook-triage-vim.md", "runbook-calamiteit-igj.md",
      "taxonomy-incidentcategorie.md", "metric-severity-assessment-code.md",
      "taxonomy-prisma-basisoorzaak.md"].includes(k))
    .map(([k, v]) => `### OKF-concept: ${k}\ntype: ${v.type}\n${v.body}`)
    .join("\n\n");

  const system = `Je bent een VIM-triage-agent voor een Nederlands ziekenhuis. Je classificeert één incidentmelding strikt volgens de meegeleverde OKF-kennisbundel. Antwoord UITSLUITEND met geldige JSON, zonder uitleg, zonder markdown, zonder backticks.

OKF-KENNISBUNDEL:
${okfContext}

Vereist JSON-schema:
{
 "categorie": één van [Medicatie,Val,Decubitus,Agressie,MedischHulpmiddel,Transfusie,IdentificatieVerwisseling,OverdrachtCommunicatie,Infectie,Diagnostiek,Documentatie,Overig],
 "uitkomst": één van [BijnaIncident,GeenSchade,TijdelijkeSchade,BlijvendeSchade,Overlijden],
 "gevolg": geheel getal 1-5,
 "kans": geheel getal 1-5,
 "sac": geheel getal 1-4,
 "basisoorzaak": één van [T,O,H,PRF,X],
 "vervolgacties": subset van [Registreren,BesprekenVIMcommissie,PRISMAanalyse,SIRE,MeldenIGJ],
 "igj_melding": true of false,
 "rationale": korte motivering in max 25 woorden,
 "okf_geraadpleegd": lijst van OKF-bestandsnamen die je gebruikte
}`;

  const user = `Melding ${inc.id} — afdeling ${inc.afdeling}, gemeld door ${inc.melder}:\n"${inc.tekst}"\n\nTriageer volgens de OKF-runbook.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  const data = await res.json();
  let text = data.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  text = text.replace(/```json/g, "").replace(/```/g, "").trim();
  const parsed = JSON.parse(text);
  return normalizeTriage(parsed, false);
}

/* Maak de triage-output veilig: geldige SAC 1-4, getallen en arrays. */
function normalizeTriage(r, fallback) {
  let sac = parseInt(r.sac, 10);
  if (![1, 2, 3, 4].includes(sac)) sac = 4;
  const gevolg = Math.min(5, Math.max(1, parseInt(r.gevolg, 10) || 1));
  const kans = Math.min(5, Math.max(1, parseInt(r.kans, 10) || 1));
  const basisoorzaak = PRISMA[r.basisoorzaak] ? r.basisoorzaak : "X";
  return {
    categorie: r.categorie || "Overig",
    uitkomst: r.uitkomst || "GeenSchade",
    gevolg, kans, sac, basisoorzaak,
    vervolgacties: Array.isArray(r.vervolgacties) ? r.vervolgacties : ["Registreren"],
    igj_melding: r.igj_melding === true || sac === 1,
    rationale: r.rationale || "",
    okf_geraadpleegd: Array.isArray(r.okf_geraadpleegd) ? r.okf_geraadpleegd : [],
    _fallback: fallback,
  };
}

/* ================= UI-bouwstenen ================= */

function Tag({ children, color = C.petrol, bg = "#EEF3F1", mono }) {
  return (
    <span style={{
      color, background: bg, border: `1px solid ${color}22`,
      padding: "2px 8px", borderRadius: 999, fontSize: 11.5,
      fontFamily: mono ? "ui-monospace, SFMono-Regular, Menlo, monospace" : "inherit",
      fontWeight: 600, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

function SacBadge({ sac }) {
  const s = SAC[sac] || SAC[4];
  return <Tag color="#fff" bg={s.color}>{s.label}</Tag>;
}

function Card({ children, style }) {
  return (
    <div style={{
      background: C.card, border: `1px solid ${C.line}`, borderRadius: 12,
      padding: 18, ...style,
    }}>{children}</div>
  );
}

function Eyebrow({ children }) {
  return <div style={{
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase",
    color: C.mutedSoft, marginBottom: 6,
  }}>{children}</div>;
}

/* mini-markdownrenderer met klikbare OKF-links */
function MD({ text, onLink }) {
  const lines = text.split("\n");
  const renderInline = (s, key) => {
    const parts = [];
    const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
    let last = 0, m, i = 0;
    while ((m = re.exec(s)) !== null) {
      if (m.index > last) parts.push(s.slice(last, m.index));
      if (m[1]) {
        const target = m[2];
        parts.push(
          <button key={key + "-" + i++} onClick={() => onLink && onLink(target)}
            style={{ color: C.agent, background: "none", border: "none", padding: 0,
              cursor: "pointer", fontWeight: 600, textDecoration: "underline",
              textUnderlineOffset: 2, font: "inherit" }}>{m[1]}</button>
        );
      } else if (m[3]) {
        parts.push(<strong key={key + "-" + i++} style={{ color: C.ink }}>{m[3]}</strong>);
      } else if (m[4]) {
        parts.push(<code key={key + "-" + i++} style={{
          fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12.5,
          background: "#F0F3F1", padding: "1px 5px", borderRadius: 5 }}>{m[4]}</code>);
      }
      last = re.lastIndex;
    }
    if (last < s.length) parts.push(s.slice(last));
    return parts;
  };
  return (
    <div style={{ fontSize: 13.5, lineHeight: 1.65, color: C.muted }}>
      {lines.map((ln, i) => {
        if (ln.startsWith("# "))
          return <div key={i} style={{ fontWeight: 700, color: C.ink, fontSize: 14, margin: "12px 0 4px" }}>{ln.slice(2)}</div>;
        if (ln.startsWith("- "))
          return <div key={i} style={{ paddingLeft: 14, position: "relative" }}>
            <span style={{ position: "absolute", left: 2, color: C.mutedSoft }}>·</span>
            {renderInline(ln.slice(2), i)}</div>;
        if (ln.trim() === "") return <div key={i} style={{ height: 6 }} />;
        return <div key={i}>{renderInline(ln, i)}</div>;
      })}
    </div>
  );
}

/* ================= Laag-panelen ================= */

const LAYERS = [
  { id: "arch", label: "Architectuur", icon: Layers, sub: "Overzicht van de stack" },
  { id: "lake", label: "Data Lake", icon: Database, sub: "Ruwe VIM-meldingen" },
  { id: "onto", label: "Semantische laag", icon: Network, sub: "Ontologie & taxonomieën" },
  { id: "okf", label: "OKF-kennisbundel", icon: BookOpen, sub: "Knowledge atoms" },
  { id: "agent", label: "AI-agent triage", icon: Bot, sub: "Classificatie & routing" },
  { id: "report", label: "Rapportage", icon: FileBarChart, sub: "Bestuursdashboard" },
];

function ArchPanel({ go }) {
  const rows = [
    { n: "05", t: "Rapportagelaag", d: "Bestuursdashboard, KPI's, calamiteitenratio, IGJ-signaal.", to: "report", icon: FileBarChart, accent: C.petrol },
    { n: "04", t: "AI-agent (triage)", d: "Leest de OKF-bundel, classificeert elke melding en bepaalt de vervolgroute. MCP levert de runtime-verbinding; OKF levert de kennis.", to: "agent", icon: Bot, accent: C.agent },
    { n: "03", t: "OKF-kennislaag", d: "Google Open Knowledge Format (v0.1): curated Markdown-concepten — metrics, tabellen, taxonomieën, runbooks — die de agent 'beloopt' als graaf.", to: "okf", icon: BookOpen, accent: C.agent },
    { n: "02", t: "Semantische laag / ontologie", d: "Klassen en relaties (Incident, Categorie, SAC, PRISMA-basisoorzaak) geven de ruwe data betekenis.", to: "onto", icon: Network, accent: C.petrolSoft },
    { n: "01", t: "Data Lake", d: "Onbewerkte, vrije-tekst VIM-meldingen in de landingszone.", to: "lake", icon: Database, accent: C.petrolSoft },
  ];
  return (
    <div>
      <Eyebrow>Referentiearchitectuur</Eyebrow>
      <h2 style={{ margin: "0 0 6px", color: C.ink, fontSize: 24, letterSpacing: -0.3 }}>
        Van ruwe melding naar bestuurbaar signaal
      </h2>
      <p style={{ color: C.muted, marginTop: 0, maxWidth: 680, fontSize: 14, lineHeight: 1.6 }}>
        Vijf lagen. Onderin de ruwe data, bovenop een dunne kennislaag in Google OKF
        die de agent leesbaar en navigeerbaar maakt zonder dat hij documenten steeds opnieuw hoeft te interpreteren.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 18 }}>
        {rows.map((r) => (
          <button key={r.n} onClick={() => go(r.to)} style={{
            display: "grid", gridTemplateColumns: "56px 1fr auto", alignItems: "center",
            gap: 14, textAlign: "left", background: C.card, border: `1px solid ${C.line}`,
            borderLeft: `3px solid ${r.accent}`, borderRadius: 12, padding: "16px 18px", cursor: "pointer",
          }}>
            <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, color: r.accent, fontWeight: 700 }}>{r.n}</span>
            <span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <r.icon size={16} color={r.accent} />
                <span style={{ fontWeight: 700, color: C.ink, fontSize: 15 }}>{r.t}</span>
              </span>
              <span style={{ color: C.muted, fontSize: 13, lineHeight: 1.5, display: "block", marginTop: 3 }}>{r.d}</span>
            </span>
            <ChevronRight size={18} color={C.mutedSoft} />
          </button>
        ))}
      </div>
      <Card style={{ marginTop: 16, background: C.agentSoft, borderColor: `${C.agent}33` }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <Cpu size={18} color={C.agent} style={{ marginTop: 2, flexShrink: 0 }} />
          <div style={{ fontSize: 13, color: C.ink, lineHeight: 1.6 }}>
            <strong>OKF vs. MCP.</strong> MCP is de <em>socket</em> — hoe de agent tijdens runtime
            verbindt met tools en live data. OKF is de <em>kennis die door die socket stroomt</em> —
            stabiele, gecureerde concepten die de agent leest vóórdat hij handelt. In deze simulatie
            leest de agent de OKF-bundel als context bij elke triage.
          </div>
        </div>
      </Card>
    </div>
  );
}

function LakePanel() {
  return (
    <div>
      <Eyebrow>Laag 01 · Data Lake</Eyebrow>
      <h2 style={{ margin: "0 0 4px", color: C.ink, fontSize: 22 }}>Ruwe VIM-meldingen</h2>
      <p style={{ color: C.muted, marginTop: 0, fontSize: 14 }}>
        {INCIDENTS.length} onbewerkte meldingen, vrije tekst. Nog geen structuur of classificatie.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
        {INCIDENTS.map((i) => (
          <Card key={i.id} style={{ padding: 14 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
              <Tag mono>{i.id}</Tag>
              <Tag color={C.petrolSoft} bg="#EAF1EF">{i.afdeling}</Tag>
              <span style={{ fontSize: 12, color: C.mutedSoft }}>{i.melder} · {i.datum}</span>
            </div>
            <div style={{ fontSize: 13.5, color: C.ink, lineHeight: 1.55 }}>{i.tekst}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function OntoPanel() {
  const block = (title, items, color) => (
    <Card style={{ padding: 14 }}>
      <div style={{ fontWeight: 700, color: C.ink, fontSize: 13.5, marginBottom: 8 }}>{title}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {items.map((x) => <Tag key={x} color={color} bg={`${color}14`}>{x}</Tag>)}
      </div>
    </Card>
  );
  return (
    <div>
      <Eyebrow>Laag 02 · Semantische laag</Eyebrow>
      <h2 style={{ margin: "0 0 4px", color: C.ink, fontSize: 22 }}>VIM-ontologie</h2>
      <p style={{ color: C.muted, marginTop: 0, fontSize: 14 }}>
        Klassen, taxonomieën en relaties die betekenis geven aan een ruwe melding.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10, marginTop: 14 }}>
        {block("Categorie", Object.values(CAT), C.petrol)}
        {block("Uitkomst", ["Bijna-incident", "Geen schade", "Tijdelijke schade", "Blijvende schade", "Overlijden"], C.petrolSoft)}
        {block("Ernstniveau (SAC)", Object.values(SAC).map((s) => s.label), C.sac2)}
        {block("Basisoorzaak (PRISMA)", Object.values(PRISMA), C.agent)}
        {block("Vervolgactie", ["Registreren", "Bespreken VIM-commissie", "PRISMA-analyse", "SIRE", "Melden IGJ"], C.petrol)}
      </div>
      <Card style={{ marginTop: 12 }}>
        <div style={{ fontWeight: 700, color: C.ink, fontSize: 13.5, marginBottom: 10 }}>Relaties</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          {[
            ["Incident", "heeftCategorie", "Categorie"],
            ["Incident", "heeftErnst", "Ernstniveau (SAC)"],
            ["Incident", "vondPlaatsOp", "Afdeling"],
            ["Incident", "heeftBasisoorzaak", "Basisoorzaak"],
            ["Incident", "vereistVervolgactie", "Vervolgactie"],
          ].map(([a, r, b], i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <Tag color={C.ink} bg="#EEF3F1">{a}</Tag>
              <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12, color: C.agent }}>{r}</span>
              <ArrowRight size={13} color={C.mutedSoft} />
              <Tag color={C.petrol} bg="#EAF1EF">{b}</Tag>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function OkfPanel() {
  const [active, setActive] = useState("runbook-triage-vim.md");
  const file = OKF[active];
  const typeColor = { Runbook: C.agent, Metric: C.sac2, Taxonomy: C.petrol, Table: C.petrolSoft, Dataset: C.petrolSoft, Ontology: C.agent };
  return (
    <div>
      <Eyebrow>Laag 03 · Google Open Knowledge Format</Eyebrow>
      <h2 style={{ margin: "0 0 4px", color: C.ink, fontSize: 22 }}>OKF-kennisbundel</h2>
      <p style={{ color: C.muted, marginTop: 0, fontSize: 14 }}>
        Eén Markdown-concept per bestand. Links maken er een graaf van die de agent kan belopen.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 12, marginTop: 14 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {Object.entries(OKF).map(([k, v]) => (
            <button key={k} onClick={() => setActive(k)} style={{
              textAlign: "left", background: active === k ? C.agentSoft : C.card,
              border: `1px solid ${active === k ? C.agent + "55" : C.line}`, borderRadius: 10,
              padding: "9px 11px", cursor: "pointer",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                <FileText size={13} color={typeColor[v.type] || C.muted} />
                <span style={{ fontSize: 10.5, fontFamily: "ui-monospace, Menlo, monospace",
                  color: typeColor[v.type] || C.muted, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>{v.type}</span>
              </div>
              <div style={{ fontSize: 12.5, color: C.ink, fontWeight: 600, lineHeight: 1.3 }}>{v.title}</div>
            </button>
          ))}
        </div>
        <Card>
          <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 11.5,
            background: "#0E3B39", color: "#CDEDE7", borderRadius: 8, padding: "10px 12px", marginBottom: 12, lineHeight: 1.7 }}>
            <div style={{ opacity: 0.6 }}>---</div>
            <div><span style={{ color: "#84D6C6" }}>type:</span> {file.type}</div>
            <div><span style={{ color: "#84D6C6" }}>title:</span> {file.title}</div>
            <div><span style={{ color: "#84D6C6" }}>description:</span> {file.description}</div>
            <div><span style={{ color: "#84D6C6" }}>resource:</span> {file.resource}</div>
            <div><span style={{ color: "#84D6C6" }}>tags:</span> [{file.tags.join(", ")}]</div>
            <div><span style={{ color: "#84D6C6" }}>timestamp:</span> {file.timestamp}</div>
            <div style={{ opacity: 0.6 }}>---</div>
          </div>
          <MD text={file.body} onLink={(t) => OKF[t] && setActive(t)} />
        </Card>
      </div>
    </div>
  );
}

/* ---------- Agent-paneel ---------- */
function AgentPanel({ results, setResults, running, runAll, runOne }) {
  return (
    <div>
      <Eyebrow>Laag 04 · AI-agent</Eyebrow>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ margin: "0 0 4px", color: C.ink, fontSize: 22 }}>Triage-agent</h2>
          <p style={{ color: C.muted, margin: 0, fontSize: 14, maxWidth: 520 }}>
            De agent leest de OKF-runbook + taxonomieën en classificeert elke melding: categorie,
            SAC, basisoorzaak en vervolgroute.
          </p>
        </div>
        <button onClick={runAll} disabled={running} style={{
          display: "flex", alignItems: "center", gap: 8, background: running ? C.mutedSoft : C.agent,
          color: "#fff", border: "none", borderRadius: 10, padding: "11px 18px", fontSize: 14,
          fontWeight: 700, cursor: running ? "default" : "pointer",
        }}>
          {running ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
          {running ? "Bezig met triage…" : "Draai triage op alle meldingen"}
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
        {INCIDENTS.map((inc) => {
          const r = results[inc.id];
          return (
            <Card key={inc.id} style={{ padding: 14, borderLeft: `3px solid ${r && !r._loading && SAC[r.sac] ? SAC[r.sac].color : C.line}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 5, flexWrap: "wrap" }}>
                    <Tag mono>{inc.id}</Tag>
                    <Tag color={C.petrolSoft} bg="#EAF1EF">{inc.afdeling}</Tag>
                  </div>
                  <div style={{ fontSize: 13, color: C.ink, lineHeight: 1.5 }}>{inc.tekst}</div>
                </div>
                {!r && !running && (
                  <button onClick={() => runOne(inc)} style={{
                    alignSelf: "flex-start", background: "#fff", color: C.agent, border: `1px solid ${C.agent}55`,
                    borderRadius: 8, padding: "6px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                    Triageer
                  </button>
                )}
                {r?._loading && <Loader2 size={18} className="spin" color={C.agent} style={{ alignSelf: "center" }} />}
              </div>

              {r && !r._loading && (
                <div style={{ marginTop: 12, borderTop: `1px solid ${C.line}`, paddingTop: 12 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                    <SacBadge sac={r.sac} />
                    <Tag color={C.petrol} bg="#EAF1EF">{CAT[r.categorie] || r.categorie}</Tag>
                    <Tag color={C.petrolSoft} bg="#EEF3F1">{r.uitkomst}</Tag>
                    <Tag color={C.agent} bg={C.agentSoft}>{PRISMA[r.basisoorzaak] || r.basisoorzaak}</Tag>
                    <Tag color={C.muted} bg="#F0F3F1" mono>gevolg {r.gevolg} · kans {r.kans}</Tag>
                    {r.igj_melding && <Tag color="#fff" bg={C.sac1}>⚠ Melden IGJ</Tag>}
                    {r._fallback && <Tag color={C.muted} bg="#F0F3F1">fallback</Tag>}
                  </div>
                  <div style={{ fontSize: 12.5, color: C.muted, fontStyle: "italic", marginBottom: 8 }}>
                    "{r.rationale}"
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    <span style={{ fontSize: 11, color: C.mutedSoft, fontFamily: "ui-monospace, Menlo, monospace" }}>OKF-walk:</span>
                    {(r.okf_geraadpleegd || []).map((f) => (
                      <span key={f} style={{ fontSize: 10.5, fontFamily: "ui-monospace, Menlo, monospace",
                        color: C.agent, background: C.agentSoft, padding: "2px 6px", borderRadius: 5 }}>{f}</span>
                    ))}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    {(r.vervolgacties || []).map((a) => (
                      <Tag key={a} color={C.ink} bg="#EEF3F1">→ {a}</Tag>
                    ))}
                  </div>
                </div>
              )}
              {r?._error && (
                <div style={{ marginTop: 10, fontSize: 12.5, color: C.sac1 }}>
                  Live-agent onbereikbaar — regelgebaseerde fallback gebruikt. Klik "Triageer" om opnieuw te proberen.
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Rapportagepaneel ---------- */
function ReportPanel({ results, go }) {
  const done = Object.values(results).filter((r) => r && !r._loading);
  const [summary, setSummary] = useState("");
  const [genning, setGenning] = useState(false);

  const stats = useMemo(() => {
    const bySac = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const byCat = {}, byAfd = {}, byOorzaak = {};
    let igj = 0;
    done.forEach((r) => {
      bySac[r.sac] = (bySac[r.sac] || 0) + 1;
      byCat[r.categorie] = (byCat[r.categorie] || 0) + 1;
      byOorzaak[r.basisoorzaak] = (byOorzaak[r.basisoorzaak] || 0) + 1;
      if (r.igj_melding) igj++;
    });
    INCIDENTS.forEach((i) => { if (results[i.id] && !results[i.id]._loading) byAfd[i.afdeling] = (byAfd[i.afdeling] || 0) + 1; });
    return { bySac, byCat, byAfd, byOorzaak, igj, total: done.length };
  }, [done, results]);

  async function genSummary() {
    setGenning(true);
    try {
      const stat = `Totaal ${stats.total} meldingen. SAC1=${stats.bySac[1]}, SAC2=${stats.bySac[2]}, SAC3=${stats.bySac[3]}, SAC4=${stats.bySac[4]}. IGJ-meldingen=${stats.igj}. Per categorie: ${Object.entries(stats.byCat).map(([k, v]) => `${k}:${v}`).join(", ")}. Basisoorzaken: ${Object.entries(stats.byOorzaak).map(([k, v]) => `${k}:${v}`).join(", ")}.`;
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6", max_tokens: 1000,
          system: "Je bent kwaliteitsadviseur patiëntveiligheid. Schrijf een korte, zakelijke bestuurssamenvatting (max 130 woorden) in het Nederlands op basis van de VIM-cijfers. Noem het belangrijkste risicosignaal, de IGJ-plicht en één concrete aanbeveling. Geen opsomming, lopende tekst.",
          messages: [{ role: "user", content: stat }],
        }),
      });
      const data = await res.json();
      setSummary(data.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim());
    } catch {
      setSummary("Samenvatting kon niet live worden gegenereerd. Kern: " +
        `${stats.igj} calamiteit(en) vereisen melding bij de IGJ binnen 3 werkdagen. ` +
        "Medicatie- en overdrachtsincidenten domineren; borg de dubbelcheck en gestructureerde overdracht (SBARR).");
    }
    setGenning(false);
  }

  if (stats.total === 0) {
    return (
      <div>
        <Eyebrow>Laag 05 · Rapportage</Eyebrow>
        <h2 style={{ margin: "0 0 4px", color: C.ink, fontSize: 22 }}>Bestuursdashboard</h2>
        <Card style={{ marginTop: 14, textAlign: "center", padding: 40 }}>
          <FileBarChart size={30} color={C.mutedSoft} style={{ marginBottom: 10 }} />
          <div style={{ color: C.ink, fontWeight: 600, marginBottom: 4 }}>Nog geen getriageerde data</div>
          <div style={{ color: C.muted, fontSize: 13.5, marginBottom: 16 }}>
            Draai eerst de triage-agent; het dashboard vult zich met de resultaten.
          </div>
          <button onClick={() => go("agent")} style={{
            background: C.agent, color: "#fff", border: "none", borderRadius: 10,
            padding: "10px 18px", fontWeight: 700, cursor: "pointer" }}>
            Naar de agent
          </button>
        </Card>
      </div>
    );
  }

  const sacData = [1, 2, 3, 4].map((s) => ({ name: SAC[s].label.split(" · ")[0], value: stats.bySac[s], color: SAC[s].color }));
  const catData = Object.entries(stats.byCat).map(([k, v]) => ({ name: CAT[k] || k, value: v })).sort((a, b) => b.value - a.value);
  const oorzaakData = Object.entries(stats.byOorzaak).map(([k, v]) => ({ name: k, value: v, full: PRISMA[k] }));
  const ratio = ((stats.bySac[1] / stats.total) * 100).toFixed(1);

  return (
    <div>
      <Eyebrow>Laag 05 · Rapportage</Eyebrow>
      <h2 style={{ margin: "0 0 4px", color: C.ink, fontSize: 22 }}>Bestuursdashboard</h2>
      <p style={{ color: C.muted, marginTop: 0, fontSize: 14 }}>
        Geaggregeerd over {stats.total} getriageerde meldingen.
      </p>

      {/* KPI-rij */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginTop: 14 }}>
        {[
          { l: "Meldingen", v: stats.total, c: C.petrol },
          { l: "Calamiteiten (SAC 1)", v: stats.bySac[1], c: C.sac1 },
          { l: "IGJ-plichtig", v: stats.igj, c: C.sac1 },
          { l: "Calamiteitenratio", v: ratio + "%", c: C.sac2 },
        ].map((k) => (
          <Card key={k.l} style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: C.muted, marginBottom: 4 }}>{k.l}</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: k.c, fontFamily: "ui-monospace, Menlo, monospace" }}>{k.v}</div>
          </Card>
        ))}
      </div>

      {stats.igj > 0 && (
        <Card style={{ marginTop: 10, background: "#FBECEA", borderColor: `${C.sac1}44`, display: "flex", gap: 10, alignItems: "center" }}>
          <ShieldAlert size={20} color={C.sac1} style={{ flexShrink: 0 }} />
          <div style={{ fontSize: 13, color: C.ink }}>
            <strong>{stats.igj} incident(en)</strong> geclassificeerd als calamiteit — melden bij de <strong>IGJ binnen 3 werkdagen</strong> en onderzoeken met PRISMA/SIRE.
          </div>
        </Card>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10, marginTop: 10 }}>
        <Card>
          <div style={{ fontWeight: 700, color: C.ink, fontSize: 13.5, marginBottom: 10 }}>Verdeling naar SAC</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={sacData} margin={{ left: -20 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: C.muted }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: C.muted }} />
              <Tooltip />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {sacData.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <div style={{ fontWeight: 700, color: C.ink, fontSize: 13.5, marginBottom: 10 }}>PRISMA-basisoorzaken</div>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={oorzaakData} dataKey="value" nameKey="name" outerRadius={65} label={(e) => e.name}>
                {oorzaakData.map((d, i) => <Cell key={i} fill={[C.petrol, C.petrolSoft, C.agent, C.sac2, C.mutedSoft][i % 5]} />)}
              </Pie>
              <Tooltip formatter={(v, n, p) => [v, p.payload.full]} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card style={{ marginTop: 10 }}>
        <div style={{ fontWeight: 700, color: C.ink, fontSize: 13.5, marginBottom: 10 }}>Meldingen per categorie</div>
        <ResponsiveContainer width="100%" height={Math.max(160, catData.length * 30)}>
          <BarChart data={catData} layout="vertical" margin={{ left: 40, right: 20 }}>
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: C.muted }} />
            <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: C.ink }} />
            <Tooltip />
            <Bar dataKey="value" fill={C.petrol} radius={[0, 4, 4, 0]} barSize={16} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      <Card style={{ marginTop: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
          <div style={{ fontWeight: 700, color: C.ink, fontSize: 13.5 }}>Bestuurssamenvatting</div>
          <button onClick={genSummary} disabled={genning} style={{
            display: "flex", alignItems: "center", gap: 6, background: genning ? C.mutedSoft : C.petrol,
            color: "#fff", border: "none", borderRadius: 8, padding: "7px 13px", fontSize: 12.5, fontWeight: 700,
            cursor: genning ? "default" : "pointer" }}>
            {genning ? <Loader2 size={13} className="spin" /> : <Bot size={13} />}
            {genning ? "Genereren…" : "Genereer met agent"}
          </button>
        </div>
        {summary
          ? <p style={{ fontSize: 13.5, color: C.ink, lineHeight: 1.65, margin: 0 }}>{summary}</p>
          : <p style={{ fontSize: 13, color: C.mutedSoft, margin: 0, fontStyle: "italic" }}>
              Laat de agent een bestuurlijke samenvatting schrijven op basis van de cijfers hierboven.
            </p>}
      </Card>
    </div>
  );
}

/* ================= App ================= */
export default function App() {
  const [layer, setLayer] = useState("arch");
  const [results, setResults] = useState({});
  const [running, setRunning] = useState(false);
  const cancel = useRef(false);

  async function triageOne(inc) {
    setResults((p) => ({ ...p, [inc.id]: { _loading: true } }));
    let out;
    try {
      out = await agentTriage(inc);
    } catch {
      out = ruleBasedTriage(inc);
      out._error = true;
    }
    setResults((p) => ({ ...p, [inc.id]: out }));
    return out;
  }

  async function runAll() {
    setRunning(true);
    cancel.current = false;
    for (const inc of INCIDENTS) {
      if (cancel.current) break;
      await triageOne(inc);
    }
    setRunning(false);
  }

  const triagedCount = Object.values(results).filter((r) => r && !r._loading).length;

  const panel = {
    arch: <ArchPanel go={setLayer} />,
    lake: <LakePanel />,
    onto: <OntoPanel />,
    okf: <OkfPanel />,
    agent: <AgentPanel results={results} setResults={setResults} running={running} runAll={runAll} runOne={triageOne} />,
    report: <ReportPanel results={results} go={setLayer} />,
  }[layer];

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: C.paper, color: C.ink,
      fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif" }}>
      <style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
        *{box-sizing:border-box}button:focus-visible{outline:2px solid ${C.agent};outline-offset:2px}`}</style>

      {/* Zijbalk: de stack */}
      <aside style={{ width: 268, flexShrink: 0, borderRight: `1px solid ${C.line}`,
        background: C.card, padding: 18, position: "sticky", top: 0, height: "100vh", overflowY: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 3 }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: C.petrol,
            display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Hospital size={17} color="#fff" />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 14, color: C.ink, lineHeight: 1 }}>St. Machteld</div>
            <div style={{ fontSize: 11, color: C.mutedSoft }}>VIM-platform (fictief)</div>
          </div>
        </div>
        <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 10, color: C.mutedSoft,
          letterSpacing: 1, textTransform: "uppercase", margin: "18px 0 8px" }}>Architectuurlagen</div>
        <nav style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {LAYERS.map((l) => {
            const on = layer === l.id;
            return (
              <button key={l.id} onClick={() => setLayer(l.id)} style={{
                display: "flex", alignItems: "center", gap: 10, textAlign: "left",
                background: on ? C.agentSoft : "transparent",
                border: `1px solid ${on ? C.agent + "44" : "transparent"}`,
                borderRadius: 9, padding: "9px 10px", cursor: "pointer" }}>
                <l.icon size={16} color={on ? C.agent : C.muted} />
                <span>
                  <span style={{ display: "block", fontSize: 13, fontWeight: on ? 700 : 600,
                    color: on ? C.ink : C.muted, lineHeight: 1.2 }}>{l.label}</span>
                  <span style={{ display: "block", fontSize: 10.5, color: C.mutedSoft }}>{l.sub}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div style={{ marginTop: 18, padding: 12, background: C.paper, borderRadius: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
            <span style={{ color: C.muted }}>Getriageerd</span>
            <span style={{ fontWeight: 700, color: C.ink, fontFamily: "ui-monospace, Menlo, monospace" }}>{triagedCount}/{INCIDENTS.length}</span>
          </div>
          <div style={{ height: 6, background: C.line, borderRadius: 99, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${(triagedCount / INCIDENTS.length) * 100}%`,
              background: C.agent, transition: "width .3s" }} />
          </div>
          {triagedCount > 0 && (
            <button onClick={() => setResults({})} style={{
              display: "flex", alignItems: "center", gap: 5, marginTop: 10, background: "none",
              border: "none", color: C.muted, fontSize: 11.5, cursor: "pointer", padding: 0 }}>
              <RotateCcw size={12} /> Reset triage
            </button>
          )}
        </div>
      </aside>

      {/* Hoofdpaneel */}
      <main style={{ flex: 1, padding: "26px 30px", maxWidth: 940, margin: "0 auto", width: "100%" }}>
        {panel}
        <div style={{ marginTop: 28, paddingTop: 14, borderTop: `1px solid ${C.line}`,
          fontSize: 11.5, color: C.mutedSoft }}>
          Fictieve simulatie voor onderwijs. Data lake → semantische laag (ontologie) → Google OKF → AI-agent → rapportage.
        </div>
      </main>
    </div>
  );
}
