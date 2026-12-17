/* =====================================================================
   PORTFOLIO : code principal
   Le contenu vient de l'objet DATA, en haut de index.html.
   1. Outils   2. Navigation   3. Pages   4. Recherche   5. Terminal
   6. Sons, thème, présentation   7. Scène 3D   8. Hors ligne
   ===================================================================== */
import { ipVersNombre, nombreVersIp, masque, reseau, diffusion } from "./labo-moteur.js";

/* ---------- 1. Outils ---------- */
const D = DATA, $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])).replace(/ ([?!:;»])/g, "\u00a0$1");
const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const REDUIT = matchMedia("(prefers-reduced-motion: reduce)").matches;
const memo = { lire: k => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
const DESSINS = {
  fleche: '<path d="M5 12h14M13 6l6 6-6 6"/>', gauche: '<path d="M19 12H5M11 6l-6 6 6 6"/>', loupe: '<circle cx="11" cy="11" r="6.500"/><path d="m20 20-4-4"/>', menu: '<path d="M4 8h16M4 16h16"/>', croix: '<path d="m6 6 12 12M18 6 6 18"/>', coche: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  son: '<path d="M4 9.500v5h3.500l5 4v-13l-5 4zM16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>', muet: '<path d="M4 9.500v5h3.500l5 4v-13l-5 4zM16.500 9.500l5 5M21.500 9.500l-5 5"/>',
  soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M18.400 5.600l-1.100 1.100M6.700 17.300l-1.100 1.100"/>', lune: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/>'
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${DESSINS[n]}</svg>`;
const EXT = 'target="_blank" rel="noopener"';
const chap = (p, k) => { const m = p.titre.match(/^Chapitre\s+(\d+)\s*[–—-]\s*(.+)$/i); return { num: m ? m[1] : k + 1, nom: m ? m[2] : p.titre }; };
const docCV = D.documents.find(d => d.lien && /cv/i.test(d.titre));
const url = f => encodeURI(f);
let minuteur;
function toast(t) { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(minuteur); minuteur = setTimeout(() => $("toast").classList.remove("on"), 2400); }
async function copier(t, m) { try { await navigator.clipboard.writeText(t); toast(m); } catch { toast("Copie impossible ici : " + t); } }
function telecharger(f) { const a = document.createElement("a"); a.href = url(f); a.download = ""; document.body.append(a); a.click(); a.remove(); }

/* ---------- 2. Navigation ----------
   L'adresse après le # choisit la page. Les anciens liens restent valables. */
const PAGES = [["accueil", "Accueil"], ["profil", "Profil"], ["competences", "Compétences"], ["realisations", "Réalisations"], ["veille", "Veille"], ["contact", "Contact"]];
const ALIAS = { apropos: ["profil"], parcours: ["profil", "parcours"], objectifs: ["profil", "objectifs"], documents: ["profil", "documents"], blocs: ["competences", "blocs"], synthese: ["competences", "synthese"], techniques: ["competences", "techniques"], calculatrice: ["competences", "calculatrice"], projets: ["realisations", "chapitres"], chapitres: ["realisations", "chapitres"], stages: ["realisations", "stages"], labo: ["realisations"] };
let page = "", vue = "", defile = 0, preuve = null, labo = null;
function lire(h) {
  let t = h.replace(/^#/, ""); try { t = decodeURIComponent(t); } catch { }
  const [a, b] = t.split("/");
  if (ALIAS[a]) return { nom: a, p: ALIAS[a][0], ancre: b ? null : ALIAS[a][1], b };
  return PAGES.some(x => x[0] === a) ? { nom: a, p: a, b } : { nom: "accueil", p: "accueil" };
}
function aller(h) { h = "#" + String(h).replace(/^#/, ""); if (h !== location.hash) history.pushState(null, "", h); afficher(); }
function afficher() {
  const r = lire(location.hash), nouvelle = r.p !== page, avant = vue;
  vue = r.nom === "labo" ? "labo" : r.nom === "projets" && D.projets[r.b - 1] ? "chapitre" : r.p === "veille" && r.b && D.veilles.some(v => v.id === r.b) ? "lecture" : "liste";
  if (!nouvelle && avant === "liste" && vue !== "liste") defile = scrollY;
  page = r.p;
  document.querySelectorAll(".page").forEach(s => s.classList.toggle("on", s.id === page));
  document.querySelectorAll("#nav a").forEach(a => a.hash === "#" + page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  fermerMenu();
  $("r-liste").hidden = page === "realisations" && vue !== "liste"; $("r-chapitre").hidden = vue !== "chapitre"; $("r-labo").hidden = vue !== "labo";
  $("v-liste").hidden = vue === "lecture"; $("v-lecture").hidden = vue !== "lecture";
  if (vue === "chapitre") chapitre(r.b - 1); else preuve = null;
  if (vue === "lecture") lectureVeille(D.veilles.find(v => v.id === r.b));
  if (vue === "labo") ouvrirLabo(r.b); else labo?.arreter();
  if (page === "veille" && vue === "liste") cadenas();
  document.title = `${PAGES.find(x => x[0] === page)[1]}, portfolio de ${D.nom}`;
  if (r.ancre) $("s-" + r.ancre).scrollIntoView();
  else scrollTo(0, !nouvelle && avant !== "liste" && vue === "liste" ? defile : 0);
  if (nouvelle && document.activeElement !== document.body && !document.querySelector("dialog[open]")) $("main").focus({ preventScroll: true });
  majPres(); auDefilement();
}
addEventListener("popstate", afficher);
function fermerMenu() { $("nav").classList.remove("open"); $("menu").setAttribute("aria-expanded", "false"); }
document.addEventListener("click", e => {
  const cible = e.target.closest("a,button,summary,.check input");
  if (cible && !cible.disabled) jouer(cible.dataset.son || "clic");
  const c = e.target.closest("[data-copie]"); if (c) return copier(c.dataset.copie, c.dataset.msg);
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (a.dataset.comp) preuve = { comp: a.dataset.comp };
  const id = decodeURIComponent(a.hash.slice(1)), el = document.getElementById(id);
  if (el && /^doc-/.test(id)) el.scrollIntoView({ behavior: REDUIT ? "auto" : "smooth" }); else aller(id);
});

/* ---------- 3. Pages ---------- */
// Accueil
$("nom").textContent = D.nom;
$("nav").innerHTML = PAGES.map(([i, l]) => `<a href="#${i}">${l}</a>`).join("");
$("h1").innerHTML = D.nom.split(" ").map(x => `<span>${esc(x)}</span>`).join(" ");
$("h-texte").textContent = D.recherche.texte; $("h-dates").textContent = D.recherche.dates;
$("h-cv").href = url(docCV.lien); $("mail").href = "mailto:" + D.contact.email; $("mail").textContent = D.contact.email;
const etape = o => `<li class="${/en cours/i.test(o.etat) ? "now" : ""}"><b>${esc(o.titre)}</b><span>${esc(o.etat[0].toUpperCase() + o.etat.slice(1))}</span></li>`;
$("etapes").innerHTML = $("p-cap").innerHTML = D.objectifs.map(etape).join("");
const techs = D.competences.flatMap(c => c.items);
const ACCES = {
  real: ["Réalisations", `${D.projets.length} chapitres et un labo réseau interactif`, "#realisations"],
  veille: ["Veille technologique", D.veilles[0].titre, "#veille"],
  parcours: ["Parcours", `${D.parcours[0].titre}, ${D.parcours[0].lieu}`, "#parcours"],
  comp: ["Compétences", techs.slice(0, 5).map(t => t.nom).join(", ") + "…", "#competences"],
  cv: ["CV", "Le document PDF", url(docCV.lien)],
  contact: ["Me contacter", "E-mail, téléphone, LinkedIn ou formulaire", "#contact"]
};
const ORDRE = { observateur: ["real", "veille", "parcours", "comp", "cv", "contact"], jury: ["real", "veille", "comp", "parcours", "cv", "contact"], recruteur: ["cv", "comp", "contact", "real", "parcours", "veille"] };
$("rangs").innerHTML = ORDRE.observateur.map(k => `<li data-k="${k}"><a href="${ACCES[k][2]}" ${k === "cv" ? EXT : ""}><b>${ACCES[k][0]}</b><span>${esc(ACCES[k][1])}</span>${ico("fleche")}</a></li>`).join("");
$("bascule").onclick = e => {
  const v = e.target.closest("button")?.dataset.v; if (!v) return;
  const li = [...$("rangs").children], y = new Map(li.map(x => [x, x.getBoundingClientRect().top]));
  ORDRE[v].forEach(k => $("rangs").append(li.find(x => x.dataset.k === k)));
  $("bascule").dataset.v = v; $("bascule").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v));
  if (!REDUIT) li.forEach(x => { const d = y.get(x) - x.getBoundingClientRect().top; if (d) x.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" }); });
};

// Profil
const coupe = D.apropos.search(/[.!?]\s/);
$("p-chapo").textContent = D.apropos.slice(0, coupe + 1); $("p-suite").innerHTML = `${esc(D.apropos.slice(coupe + 2))}<br><br>${esc(D.intro)}`;
$("p-infos").innerHTML = [["Formation", D.titre.replace(/^Étudiant en /, "")], ["Ville", D.contact.ville], ["Centres d'intérêt", D.interets.join(", ")], ["Qualités", D.qualites.join(", ")]].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join("");
$("p-parcours").innerHTML = D.parcours.map(p => `<li><time>${esc(p.date)}</time><div><h3>${esc(p.titre)}</h3><p>${esc(p.lieu)}</p><p class="doux">${esc(p.desc)}</p></div></li>`).join("");
$("p-docs").innerHTML = D.documents.map(d => `<li><b>${esc(d.titre)}</b>${d.lien ? `<a class="lien" href="${url(d.lien)}" ${EXT}>Ouvrir</a><a class="btn" href="${url(d.lien)}" download>Télécharger</a>` : `<span class="doux">Après le stage</span>`}</li>`).join("");

// Compétences
$("c-blocs").innerHTML = D.blocs.map(b => { const [a, t] = b.titre.split(" · "); return `<li><em>${esc(a)}</em><h3>${esc(t || a)}</h3><p>${esc(b.desc)}</p></li>`; }).join("");
$("c-techs").innerHTML = D.competences.map(c => `<div><h3>${esc(c.cat)}</h3>${c.items.map(i => `<div class="tech"><b>${esc(i.nom)}</b><span>${i.niveau >= 70 ? "Avancé" : i.niveau >= 40 ? "Intermédiaire" : "Débutant"}, ${i.niveau}&nbsp;%</span><div class="jauge"><i style="width:${i.niveau}%"></i></div></div>`).join("")}</div>`).join("");
const S = D.synthese;
$("c-syn").innerHTML = `<thead><tr><th>Compétence</th>${S.colonnes.map(c => `<th class="c">${esc(c)}</th>`).join("")}</tr></thead><tbody>${S.lignes.map(l => `<tr><td>${esc(l.comp)}</td>${S.colonnes.map((c, j) => {
  if (!l.valide[j]) return `<td class="c"><span aria-label="Non travaillée">–</span></td>`;
  const n = c.match(/^Ch\.?\s*(\d+)/i)?.[1], lien = n ? "#projets/" + n : "#stages";
  return `<td class="c"><a class="preuve" href="${lien}" data-comp="${esc(l.comp)}" data-son="ouverture" aria-label="Voir la preuve : ${esc(c)}" title="Ouvrir ${esc(c)}">${ico("coche")}</a></td>`;
}).join("")}</tr>`).join("")}</tbody>`;
$("c-note").innerHTML = `<span><b>${S.lignes.filter(l => l.valide.some(Boolean)).length} sur ${S.lignes.length}</b> compétences travaillées</span><span><b>${S.lignes.flatMap(l => l.valide).filter(Boolean).length}</b> validations</span>`;

// Calculatrice IPv4
function ipv4(t, c) {
  const ip = ipVersNombre(t); c = Number(c);
  if (ip === null || !Number.isInteger(c) || c < 0 || c > 32) return null;
  const net = reseau(ip, c), bc = diffusion(ip, c), a = ip >>> 24, b = (ip >>> 16) & 255;
  return { ip, c, net, bc, hotes: c === 32 ? 1 : c === 31 ? 2 : 2 ** (32 - c) - 2, un: c >= 31 ? net : net + 1, fin: c >= 31 ? bc : bc - 1,
    classe: a < 128 ? "A" : a < 192 ? "B" : a < 224 ? "C" : a < 240 ? "D" : "E",
    type: a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ? "Privée" : a === 127 ? "Bouclage (localhost)" : a === 169 && b === 254 ? "Lien local (APIPA)" : a >= 224 && a < 240 ? "Multicast" : a >= 240 ? "Réservée" : a === 0 ? "Réseau courant" : "Publique" };
}
function calcul() {
  const m = $("ip-a").value.match(/^\s*([^/\s]+)\s*\/\s*(\d{1,2})\s*$/); if (m) { $("ip-a").value = m[1]; $("ip-c").value = m[2]; }
  const c = $("ip-c").value, r = c === "" ? null : ipv4($("ip-a").value, c);
  $("ip-p").innerHTML = [8, 16, 24, 26, 30].map(x => `<button type="button" aria-pressed="${String(x) === c}">/${x}</button>`).join("");
  if (!r) { $("ip-b").innerHTML = ""; $("ip-r").innerHTML = `<p class="err" style="grid-column:1/-1">Écrivez 4 nombres entre 0 et 255 (exemple : 192.168.1.10) et un masque entre 0 et 32.</p>`; return; }
  const b = r.ip.toString(2).padStart(32, "0");
  $("ip-b").innerHTML = `<div class="bits" role="img" aria-label="Adresse en binaire : ${b}">${[0, 8, 16, 24].map(o => `<span>${[...b.slice(o, o + 8)].map((x, i) => `<i class="${o + i < r.c ? "" : "h"}">${x}</i>`).join("")}</span>`).join("")}</div><p class="leg">${r.c} bits pour le réseau (bleu-vert), ${32 - r.c} pour les machines (jaune)</p>`;
  $("ip-r").innerHTML = [["Adresse réseau", `${nombreVersIp(r.net)}/${r.c}`], ["Masque", nombreVersIp(masque(r.c))], ["Diffusion (broadcast)", nombreVersIp(r.bc)], ["Première adresse", nombreVersIp(r.un)], ["Dernière adresse", nombreVersIp(r.fin)], ["Hôtes utilisables", r.hotes.toLocaleString("fr-FR")], ["Classe", r.classe], ["Type", r.type]].map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join("");
}
$("ip-a").oninput = $("ip-c").oninput = calcul; $("ip-form").onsubmit = e => e.preventDefault();
$("ip-p").onclick = e => { const b = e.target.closest("button"); if (b) { $("ip-c").value = b.textContent.slice(1); calcul(); } }; calcul();

// Réalisations : liste des chapitres
let filtre = "";
function liste() {
  const q = norm($("r-q").value).split(/\s+/).filter(Boolean);
  $("r-f").innerHTML = ["", ...new Set(D.projets.flatMap(p => p.tags))].map(t => `<button type="button" data-t="${esc(t)}" aria-pressed="${t === filtre}">${t || "Tous"}</button>`).join("");
  const l = D.projets.map((p, k) => ({ p, k })).filter(({ p }) => (!filtre || p.tags.includes(filtre)) && q.every(m => norm(p.titre + p.desc + p.tags).includes(m)));
  $("r-n").textContent = `${l.length} chapitre${l.length > 1 ? "s" : ""}`;
  $("r-l").innerHTML = l.map(({ p, k }) => { const c = chap(p, k); return `<li><a href="#projets/${k + 1}"><span class="num">${c.num}</span><b>${esc(c.nom)}</b><span class="desc">${esc(p.desc)}</span>${ico("fleche")}</a></li>`; }).join("") || `<li class="vide">Aucun chapitre trouvé. Essayez un autre mot ou choisissez « Tous ».</li>`;
}
$("r-q").oninput = liste; $("r-f").onclick = e => { const b = e.target.closest("button"); if (b) { filtre = b.dataset.t; liste(); } }; liste();
$("r-s").innerHTML = D.stages.map(s => { const vide = !s.entreprise || /^Nom de l.entreprise$/.test(s.entreprise); return `<div class="stage"><div><h3>${esc(s.titre)}</h3><p>${esc(s.date)}</p><p class="doux">${vide ? "Je cherche une entreprise pour m'accueillir." : esc(s.entreprise + ". " + s.desc)}</p></div>${vide ? `<a class="btn" href="#contact">Me proposer un stage</a>` : ""}</div>`; }).join("");

// Réalisations : lecture d'un chapitre (le Word est converti en page web par mammoth)
const lus = {}; let jeton = 0;
const script = src => new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s); });
async function chapitre(i) {
  const P = D.projets[i], c = chap(P, i), u = url(P.fichier), prec = D.projets[i - 1], suiv = D.projets[i + 1], moi = ++jeton;
  $("r-chapitre").innerHTML = `<a class="retour" href="#chapitres" data-son="retour">${ico("gauche")}Tous les chapitres</a>
${preuve ? `<div class="bandeau"><span>Preuve pour la compétence : <b>${esc(preuve.comp)}</b></span><a class="lien" href="#synthese" data-son="retour">Revenir au tableau</a></div>` : ""}
<div class="entete"><h1>${esc(c.nom)}</h1><p class="chapo">${esc(P.desc)}</p><div class="act"><a class="btn" href="${u}" download>Télécharger le fichier</a><span class="doux" id="d-t">Chapitre ${c.num}</span></div></div>
<div class="lecteur seul" id="d-l"><nav class="som" id="d-s" aria-label="Sommaire" hidden></nav><article class="doc" id="d-v"><p class="doux">Chargement du document…</p></article></div>
<nav class="suite" aria-label="Autres chapitres">${prec ? `<a class="lien" href="#projets/${i}">Précédent : ${esc(chap(prec, i - 1).nom)}</a>` : "<span></span>"}${suiv ? `<a class="lien" href="#projets/${i + 2}">Suivant : ${esc(chap(suiv, i + 1).nom)}</a>` : ""}</nav>`;
  const v = $("d-v");
  if (/\.pdf$/i.test(P.fichier)) { v.innerHTML = `<iframe src="${u}" title="${esc(P.titre)}"></iframe>`; return; }
  try {
    if (!lus[u]) {
      if (!window.mammoth) await script("assets/vendor/mammoth.min.js");
      const r = await fetch(u); if (!r.ok) throw r.status;
      lus[u] = (await window.mammoth.convertToHtml({ arrayBuffer: await r.arrayBuffer() })).value;
    }
    if (moi !== jeton) return;
    v.innerHTML = lus[u];
    const t1 = v.querySelector("h1"); if (t1 && norm(t1.textContent).includes(norm(c.nom))) t1.remove();   // le titre est déjà en haut de la page
    v.querySelectorAll("table").forEach(t => { const d = document.createElement("div"); d.className = "tw"; t.replaceWith(d); d.append(t); });
    v.querySelectorAll("a[href]").forEach(a => { if (!a.getAttribute("href").startsWith("#")) { a.target = "_blank"; a.rel = "noopener"; } });
    $("d-t").textContent = `Chapitre ${c.num}, environ ${Math.max(1, Math.round(v.textContent.trim().split(/\s+/).length / 200))} min de lecture`;
    const hs = [...v.querySelectorAll("h1,h2,h3")].filter(h => h.textContent.trim()); hs.forEach((h, n) => h.id = "doc-" + n);
    if (hs.length > 1) { $("d-s").innerHTML = hs.map(h => `<a href="#${h.id}" class="l${h.tagName[1]}">${esc(h.textContent.trim())}</a>`).join(""); $("d-s").hidden = false; $("d-l").classList.remove("seul"); auDefilement(); }
  } catch { if (moi === jeton) v.innerHTML = `<p>L'aperçu n'a pas pu se charger. Le fichier reste disponible avec « Télécharger le fichier ».</p>`; }
}
function auDefilement() {
  if (vue !== "chapitre") return;
  const l = [...document.querySelectorAll("#d-s a")]; let on = l[0];
  l.forEach(a => { if (document.getElementById(a.hash.slice(1))?.getBoundingClientRect().top < 160) on = a; }); l.forEach(a => a.classList.toggle("on", a === on));
}
addEventListener("scroll", auDefilement, { passive: true });

// Réalisations : labo réseau (chargé seulement quand on l'ouvre)
async function ouvrirLabo(id) {
  const m = await import("./labo.js");
  if (vue !== "labo") return;
  labo ||= m.creerLabo($("r-labo"), { jouer, ico, esc, reduit: () => REDUIT || document.body.classList.contains("pres"), memo });
  labo.ouvrir(id);
}

// Veille
$("v-liste").innerHTML = D.veilles.map((V, i) => `<div class="vtete"><div>${i ? "" : "<h1>Veille</h1>"}<h2 style="margin-top:${i ? 0 : 40}px">${esc(V.titre)}</h2><p class="chapo" style="margin-top:12px">${esc(V.desc)}</p><div class="act"><a class="btn" href="#veille/${V.id}" data-son="ouverture">Lire la veille</a>${V.site ? `<a class="lien" href="${V.site}" ${EXT}>Voir le site de ma veille</a>` : ""}</div></div>${i ? "" : `<div class="cadenas" id="cadenas" aria-hidden="true"></div>`}</div><div class="chiffres">${V.essentiel.map(e => `<div><b>${esc(e.v)}</b><span>${esc(e.t)}</span></div>`).join("")}</div>`).join("");
function lectureVeille(V) {
  const tab = (h, l) => `<div class="tw"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${l.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const gras = t => { const m = t.match(/^(.+?[.!?])\s+(.+)$/); return m ? `<b>${esc(m[1])}</b> ${esc(m[2])}` : esc(t); };
  const s = [["Présentation", V.presentation && tab(["Élément", "Détail"], V.presentation)], ["Définition", V.definition && `<p>${esc(V.definition)}</p>`], ["Chiffres clés", V.chiffres && tab(["Indicateur", "Valeur", "Source"], V.chiffres)], ["Groupes les plus actifs", V.groupes && tab(["Groupe", "Ce qu'on sait", "Sources"], V.groupes)],
    ["Faits marquants", V.faits && `<ol class="faits">${V.faits.map(f => `<li><time>${esc(f.date)}</time><div><h3>${esc(f.titre)}</h3><p>${esc(f.desc)}</p><small>Source : ${esc(f.src)}</small></div></li>`).join("")}</ol>`],
    ["Tendances", V.tendances && `<ul class="puces">${V.tendances.map(t => `<li><b>${esc(t[0])}</b><br>${esc(t[1])}</li>`).join("")}</ul>`],
    ["Se protéger", V.protection && `<p class="doux">Cochez les mesures déjà en place chez vous ou dans votre entreprise.</p><div id="v-c">${V.protection.map(p => `<label class="check"><input type="checkbox"><span><b>${esc(p[1])}</b><small>Contre : ${esc(p[0])}</small></span></label>`).join("")}</div><p id="v-s" role="status" style="font-weight:600;margin-top:10px"></p><p class="doux" style="margin-top:10px">${esc(V.protectionNote)}</p>`],
    ["Esprit critique", V.critique && `<ul class="puces">${V.critique.map(c => `<li>${gras(c)}</li>`).join("")}</ul>`],
    ["Sources", V.sources && `<div class="tw"><table><thead><tr><th>N°</th><th>Source</th><th>Date</th></tr></thead><tbody>${V.sources.map(x => `<tr><td>${x.n}</td><td><a href="${esc(x.lien)}" ${EXT}>${esc(x.titre)}</a></td><td>${esc(x.date)}</td></tr>`).join("")}</tbody></table></div>`]].filter(x => x[1]);
  $("v-lecture").innerHTML = `<a class="retour" href="#veille" data-son="retour">${ico("gauche")}Veille</a><div class="entete"><h1>${esc(V.titre)}</h1><p class="chapo">${esc(V.tags.at(-1))}</p>${V.site ? `<div class="act"><a class="btn" href="${V.site}" ${EXT}>Voir le site de ma veille</a></div>` : ""}</div>${s.map(([t, h], i) => `<details class="vsec" ${i < 2 ? "open" : ""}><summary>${t}</summary><div>${h}</div></details>`).join("")}`;
  const score = () => { const b = [...$("v-c").querySelectorAll("input")], n = b.filter(x => x.checked).length, r = b.length - n; $("v-s").textContent = !n ? `Aucune mesure cochée sur ${b.length}.` : r ? `${n} mesure${n > 1 ? "s" : ""} sur ${b.length}. Il reste ${r} porte${r > 1 ? "s" : ""} d'entrée à fermer.` : `Les ${n} mesures sont en place. Pensez à les tester régulièrement.`; };
  if ($("v-c")) { $("v-c").onchange = score; score(); }
}

// Contact
$("k-chapo").textContent = `${D.recherche.texte.replace(/^.*?je cherche/i, "Je cherche")} ${D.recherche.dates}.`;
const C = D.contact, tel = String(C.telephone).replace(/\s/g, "");
$("k-l").innerHTML = [["E-mail", `<a href="mailto:${C.email}">${C.email}</a>`, C.email, "E-mail copié"], ["Téléphone", `<a href="tel:${tel}">${tel.replace(/(\d{2})(?=\d)/g, "$1 ")}</a>`, tel, "Numéro copié"], C.linkedin && ["LinkedIn", `<a href="${esc(C.linkedin)}" ${EXT}>Voir mon profil</a>`, C.linkedin, "Lien copié"], C.github && ["GitHub", `<a href="${esc(C.github)}" ${EXT}>Voir mon GitHub</a>`, C.github, "Lien copié"], ["Ville", esc(C.ville)]].filter(Boolean).map(([k, v, cp, m]) => `<li><div><span>${k}</span><b>${v}</b></div>${cp ? `<button data-copie="${esc(cp)}" data-msg="${m}">Copier</button>` : ""}</li>`).join("");
$("form").onsubmit = async e => {
  e.preventDefault(); if ($("f-h").value) return;
  const n = $("f-n").value.trim(), m = $("f-e").value.trim(), t = $("f-m").value.trim(), s = $("f-s"), b = $("f-b");
  b.disabled = true; b.textContent = "Envoi en cours…"; s.textContent = "";
  try {
    const r = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ access_key: C.web3forms, subject: `Message depuis ton portfolio (${n})`, from_name: "Portfolio : " + n, name: n, email: m, replyto: m, message: t }) });
    if (!r.ok || !(await r.json()).success) throw 0;
    s.className = "ok"; s.textContent = "Message envoyé, merci. Je vous réponds vite."; $("form").reset();
  } catch {
    s.className = "err"; s.innerHTML = `L'envoi n'a pas marché. <a class="lien" href="mailto:${C.email}?subject=${encodeURIComponent("Message depuis le portfolio")}&body=${encodeURIComponent(t + "\n\n" + n + " (" + m + ")")}">Envoyer avec votre messagerie</a>`;
  }
  b.disabled = false; b.textContent = "Envoyer le message";
};

/* ---------- 4. Recherche (Ctrl + K) ---------- */
const CHOIX = [...PAGES.map(([i, l]) => [l, "Page", () => aller(i)]), ["Parcours", "Profil", () => aller("parcours")], ["Tableau de synthèse", "Compétences", () => aller("synthese")], ["Calculatrice IPv4", "Compétences", () => aller("calculatrice")], ["Labo réseau", "Réalisations", () => aller("labo")], ["Stages", "Réalisations", () => aller("stages")],
  ...D.projets.map((p, i) => [p.titre, "Chapitre", () => aller("projets/" + (i + 1)), p.desc + p.tags]), ...D.veilles.map(v => [v.titre, "Veille", () => aller("veille/" + v.id), v.desc]),
  ["Télécharger le CV", "Action", () => telecharger(docCV.lien)], ["Copier l'e-mail", "Action", () => copier(C.email, "E-mail copié")], ["Changer de thème", "Action", () => changerTheme()], ["Mode présentation", "Action", () => presenter(true)], ["Terminal", "Action", () => ouvrirTerminal()]];
let trouves = [], sel = 0;
function chercher() {
  const q = norm($("q").value).split(/\s+/).filter(Boolean); trouves = CHOIX.filter(c => q.every(m => norm(c[0] + " " + c[1] + " " + (c[3] || "")).includes(m))); sel = Math.max(0, Math.min(sel, trouves.length - 1));
  $("trouve").innerHTML = trouves.map((c, i) => `<li role="option" id="o${i}" data-i="${i}" aria-selected="${i === sel}">${esc(c[0])}<span>${c[1]}</span></li>`).join("") || `<li>Aucun résultat</li>`;
  $("q").setAttribute("aria-activedescendant", trouves.length ? "o" + sel : ""); $("o" + sel)?.scrollIntoView({ block: "nearest" });
}
function ouvrirRecherche() { if ($("recherche").open) return $("recherche").close(); $("term").close(); $("q").value = ""; sel = 0; $("recherche").showModal(); chercher(); }
const lancer = i => { const c = trouves[i]; if (c) { $("recherche").close(); c[2](); } };
$("q").oninput = () => { sel = 0; chercher(); };
$("q").onkeydown = e => { if (e.key === "ArrowDown") sel = Math.min(trouves.length - 1, sel + 1); else if (e.key === "ArrowUp") sel = Math.max(0, sel - 1); else if (e.key === "Enter") return e.preventDefault(), lancer(sel); else return; e.preventDefault(); chercher(); };
$("trouve").onclick = e => { const l = e.target.closest("[data-i]"); if (l) { jouer("clic"); lancer(+l.dataset.i); } };
document.querySelectorAll("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));

/* ---------- 5. Terminal ---------- */
const ecrire = (t, c) => { const d = document.createElement("div"); d.textContent = t; if (c) d.className = c; $("tout").append(d); $("tout").scrollTop = 1e6; };
const passe = []; let iP = 0; const T0 = Date.now();
const LIEUX = [...PAGES.map(p => p[0]), ...Object.keys(ALIAS)];
const allerTerm = h => { ecrire("→ " + h, "hl"); setTimeout(() => { $("term").close(); aller(h); }, 350); };
const CMD = {
  help: ["liste des commandes", () => Object.entries(CMD).filter(c => c[1][0]).forEach(([k, v]) => ecrire("  " + (v[2] || k).padEnd(20) + v[0]))],
  whoami: ["qui je suis", () => { ecrire(D.nom, "hl"); ecrire(D.titre); D.accroches.forEach(a => ecrire("  " + a, "dim")); }], about: ["à propos de moi", () => ecrire(D.apropos)],
  formation: ["mon parcours", () => D.parcours.forEach(p => ecrire(`${p.date}  ${p.titre}, ${p.lieu}`))],
  skills: ["mes compétences", () => D.competences.forEach(c => { ecrire(c.cat, "hl"); c.items.forEach(i => { const n = Math.round(i.niveau / 10); ecrire(`  ${i.nom.padEnd(15)} ${"█".repeat(n)}${"░".repeat(10 - n)} ${i.niveau} %`); }); })],
  interets: ["mes centres d'intérêt", () => ecrire(D.interets.join(", "))],
  chapitres: ["la liste des chapitres", () => D.projets.forEach((p, i) => ecrire(`  ${i + 1}  ${p.titre}`))],
  open: ["ouvre un chapitre", a => D.projets[a[0] - 1] ? allerTerm("projets/" + a[0]) : ecrire("Numéro inconnu. Tapez chapitres.", "e"), "open <n>"],
  veille: ["ouvre ma veille", () => allerTerm("veille/" + D.veilles[0].id)], labo: ["ouvre le labo réseau", () => allerTerm("labo")],
  ipcalc: ["calcule un réseau", a => { const m = a.join(" ").match(/^([\d.]+)\s*[/ ]\s*(\d{1,2})$/), r = m && ipv4(m[1], m[2]); if (!r) return ecrire("Usage : ipcalc 192.168.1.10/24", "e"); [["Réseau", `${nombreVersIp(r.net)}/${r.c}`], ["Masque", nombreVersIp(masque(r.c))], ["Broadcast", nombreVersIp(r.bc)], ["Hôtes", `${nombreVersIp(r.un)} à ${nombreVersIp(r.fin)} (${r.hotes.toLocaleString("fr-FR")})`], ["Type", r.type]].forEach(([k, v]) => ecrire("  " + k.padEnd(11) + v)); }, "ipcalc <ip/masque>"],
  ping: ["teste une page", a => { const i = PAGES.findIndex(p => p[0] === norm(a[0])); if (i < 0) return ecrire("Usage : ping veille", "e"); let k = 0; const t = setInterval(() => { ecrire(`Réponse simulée de ${PAGES[i][0]} (10.60.0.${i + 1}) : seq=${++k} ttl=64`); if (k === 3) { clearInterval(t); ecrire("3 paquets envoyés, 3 reçus", "hl"); } }, 350); }, "ping <page>"],
  neofetch: ["infos du site", () => { const s = Math.round((Date.now() - T0) / 1000); ecrire("visiteur@portfolio", "hl"); [["Formation", D.titre], ["Ville", C.ville], ["Chapitres", D.projets.length], ["Veilles", D.veilles.length], ["Technos", techs.length], ["Ouvert", `${Math.floor(s / 60)} min ${s % 60} s`]].forEach(([k, v]) => ecrire("  " + k.padEnd(11) + v)); }],
  contact: ["mes coordonnées", () => { ecrire(C.email); ecrire(C.telephone); ecrire(C.linkedin); }], cv: ["télécharge mon CV", () => { ecrire("Téléchargement du CV…", "hl"); telecharger(docCV.lien); }],
  ls: ["liste des pages", () => ecrire(LIEUX.join("  "))], goto: ["va sur une page", a => LIEUX.includes(norm(a[0])) ? allerTerm(norm(a[0])) : ecrire("Page inconnue. Tapez ls.", "e"), "goto <page>"],
  theme: ["thème clair ou sombre", () => { changerTheme(); ecrire("Thème changé."); }], matrix: ["mode matrice", () => matrice()],
  date: ["date et heure", () => ecrire(new Date().toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" }))], history: ["commandes tapées", () => passe.forEach((h, i) => ecrire(`  ${i + 1}  ${h}`))],
  clear: ["efface l'écran", () => $("tout").textContent = ""], exit: ["ferme le terminal", () => $("term").close()], echo: ["", a => ecrire(a.join(" "))], sudo: ["", () => ecrire("Bien essayé. Permission refusée.", "e")]
};
function ouvrirTerminal() { $("recherche").close(); if (!$("tout").childNodes.length) ecrire("Bienvenue. Tapez help pour voir les commandes.", "dim"); $("term").showModal(); $("tin").focus(); }
$("tform").onsubmit = e => { e.preventDefault(); const l = $("tin").value.trim(); $("tin").value = ""; if (!l) return; ecrire("$ " + l, "cmd"); passe.push(l); iP = passe.length; const [c, ...a] = l.split(/\s+/), f = Object.hasOwn(CMD, c.toLowerCase()) && CMD[c.toLowerCase()]; f ? f[1](a) : ecrire(`Commande inconnue : ${c}. Tapez help.`, "e"); };
$("tin").onkeydown = e => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); iP = Math.max(0, Math.min(passe.length, iP + (e.key === "ArrowUp" ? -1 : 1))); $("tin").value = passe[iP] || ""; } else if (e.key === "Tab" && $("tin").value) { e.preventDefault(); const m = Object.keys(CMD).filter(c => c.startsWith($("tin").value.toLowerCase())); if (m.length === 1) $("tin").value = m[0] + " "; else if (m.length) ecrire(m.join("  "), "dim"); } };
$("t-x").innerHTML = ico("croix"); $("t-x").onclick = () => $("term").close(); $("b-term").onclick = ouvrirTerminal;
function matrice() {
  $("term").close(); const c = document.createElement("canvas"), x = c.getContext("2d"); c.id = "matrice"; c.width = innerWidth; c.height = innerHeight; document.body.append(c); toast("Cliquez ou appuyez sur une touche pour sortir");
  const col = Array.from({ length: c.width / 18 | 0 }, () => Math.random() * -40); x.font = "17px monospace";
  const t = setInterval(() => { x.fillStyle = "rgba(6,17,19,.14)"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#2fb7bd"; col.forEach((y, i) => { x.fillText(Math.random() < .5 ? "0" : "1", i * 18, y * 18); col[i] = y * 18 > c.height && Math.random() > .97 ? 0 : y + 1; }); }, REDUIT ? 1e6 : 60);
  const fin = () => { clearInterval(t); c.remove(); removeEventListener("keydown", fin); }; setTimeout(() => { c.onclick = fin; addEventListener("keydown", fin); }, 200);
}

/* ---------- 6. Sons, thème, présentation ---------- */
let audio, son = memo.lire("son") === "1";
// Chaque son est une suite de [départ (s), fréquence (Hz), volume, durée (s), "bruit" ou "note"]
const SONS = { clic: [[0, 2600, .5, .03, "bruit"], [.034, 3900, 1, .03, "bruit"]], ouverture: [[0, 2600, .5, .03, "bruit"], [.03, 3900, .9, .03, "bruit"], [.05, 620, .25, .09, "note"]], retour: [[0, 3900, .8, .03, "bruit"], [.04, 2000, .5, .03, "bruit"]], reussi: [[0, 660, .5, .12, "note"], [.11, 990, .5, .22, "note"]], echec: [[0, 300, .6, .13, "note"], [.13, 220, .6, .22, "note"]] };
function jouer(nom) {
  if (!son) return;
  try {
    audio ||= new AudioContext(); audio.resume();
    for (const [d, f, v, l, type] of SONS[nom] || SONS.clic) {
      const t = audio.currentTime + .005 + d, g = audio.createGain(); g.connect(audio.destination);
      if (type === "note") { const o = audio.createOscillator(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09 * v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + l); o.connect(g); o.start(t); o.stop(t + l); }
      else { const n = audio.sampleRate * l | 0, b = audio.createBuffer(1, n, audio.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 9); const s = audio.createBufferSource(), q = audio.createBiquadFilter(); s.buffer = b; q.type = "bandpass"; q.frequency.value = f; q.Q.value = 2.2; g.gain.value = .16 * v; s.connect(q).connect(g); s.start(t); }
    }
  } catch { }
}
function majSon() { const t = son ? "Couper les sons" : "Activer les sons"; $("son").innerHTML = ico(son ? "son" : "muet"); $("son").title = t; $("son").setAttribute("aria-label", t); }
$("son").onclick = () => { son = !son; memo.ecrire("son", son ? "1" : "0"); majSon(); if (son) jouer("clic"); }; majSon();
const scenes = [];
function mettreTheme(t) { document.documentElement.dataset.theme = t; $("theme").innerHTML = ico(t === "light" ? "lune" : "soleil"); $("theme").setAttribute("aria-label", t === "light" ? "Passer au thème sombre" : "Passer au thème clair"); document.querySelector('meta[name="theme-color"]').content = t === "light" ? "#f2f6f6" : "#0c1c20"; memo.ecrire("theme-v2", t); scenes.forEach(s => s.colors()); }
function changerTheme() { mettreTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light"); }
mettreTheme(memo.lire("theme-v2") === "dark" ? "dark" : "light"); $("theme").onclick = changerTheme;
$("b-rech").innerHTML = ico("loupe"); $("b-rech").onclick = ouvrirRecherche; $("menu").innerHTML = ico("menu");
$("menu").onclick = () => $("menu").setAttribute("aria-expanded", $("nav").classList.toggle("open")); $("skip").onclick = () => $("main").focus();

let chrono = 0, tic;
const presente = () => document.body.classList.contains("pres");
function majPres() { $("p-ou").textContent = `${PAGES.find(p => p[0] === page)[1]}, ${PAGES.findIndex(p => p[0] === page) + 1} sur ${PAGES.length}`; }
function presenter(on) {
  document.body.classList.toggle("pres", on); if (!on) { clearInterval(tic); tic = 0; $("p-ch").textContent = "Chrono"; if (document.fullscreenElement) document.exitFullscreen(); } else document.documentElement.requestFullscreen?.().catch(() => { });
}
const pas = d => { const i = PAGES.findIndex(p => p[0] === page) + d; if (PAGES[i]) aller(PAGES[i][0]); };
$("p-av").innerHTML = ico("gauche"); $("p-ap").innerHTML = ico("fleche"); $("p-av").onclick = () => pas(-1); $("p-ap").onclick = () => pas(1); $("p-fin").onclick = () => presenter(false); $("b-pres").onclick = () => presenter(true);
$("p-ch").onclick = () => { if (tic) { clearInterval(tic); tic = 0; $("p-ch").textContent = "Chrono"; return; } chrono = Date.now(); const f = () => { const s = (Date.now() - chrono) / 1000 | 0; $("p-ch").textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, "0")}`; }; f(); tic = setInterval(f, 500); };
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && presente()) presenter(false); });
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); return ouvrirRecherche(); }
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input,textarea,select,.app")) return;
  if (e.key === "Escape") { if (presente()) presenter(false); else if ($("nav").classList.contains("open")) { fermerMenu(); $("menu").focus(); } return; }
  const d = e.key === "ArrowRight" || (presente() && e.key === "PageDown") ? 1 : e.key === "ArrowLeft" || (presente() && e.key === "PageUp") ? -1 : 0;
  if (!d) return;
  if (presente()) { e.preventDefault(); pas(d); } else if (vue === "chapitre") { const n = +location.hash.split("/")[1] + d; if (D.projets[n - 1]) aller("projets/" + n); }
});

/* ---------- 7. Scène 3D ---------- */
const petit = matchMedia("(max-width:820px)");
const avance = () => {
  if (petit.matches) return Math.min(1, Math.max(0, (innerHeight * .46 - $("scene").getBoundingClientRect().top) / (innerHeight * .36)));
  return Math.min(1, Math.max(0, (scrollY - innerHeight * .08) / (innerHeight * .72)));
};
async function scene(boite, options, secours) {
  const image = () => { if (secours) boite.innerHTML = '<img alt="" src="assets/scene.webp">'; else boite.hidden = true; };
  try { const { createScene } = await import("./scene.js"), s = createScene(boite, options); scenes.push(s); s.canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); image(); }); } catch { image(); }
}
let cadenasFait = false, accueilFait = false;
function cadenas() { if (cadenasFait) return; cadenasFait = true; scene($("cadenas"), { progress: () => 1, start: 1, still: REDUIT, light: true }); }
new IntersectionObserver((e, o) => { if (e[0].isIntersecting && !accueilFait) { accueilFait = true; o.disconnect(); scene($("scene"), { progress: avance, still: REDUIT, light: petit.matches }, true); } }).observe($("scene"));

/* ---------- 8. Mode hors ligne (voir sw.js) ---------- */
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.addEventListener("message", e => { if (e.data.pret) $("horsligne").textContent = "Disponible hors ligne"; });
  navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(r => r.active.postMessage({ fichiers: [...D.projets.map(p => p.fichier), ...D.documents.map(d => d.lien), ...D.veilles.map(v => v.site)].filter(Boolean).map(url) })).catch(() => { });
}
afficher();
