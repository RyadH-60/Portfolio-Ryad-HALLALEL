/* =====================================================================
   LABO RÉSEAU : affichage (les règles réseau sont dans labo-moteur.js)
   ===================================================================== */
import { creerAppareil, charger, SCENARIOS, PORTS, erreurAdresse, ipVersNombre, nombreVersIp, reseau, masque } from "./labo-moteur.js";
const FORMES = {
  pc: '<rect class="f1" x="-32" y="-26" width="64" height="42" rx="5"/><rect class="f2" x="-25" y="-19" width="50" height="28" rx="2"/><path class="f3" d="M0 16v9M-14 26h28"/>',
  switch: '<rect class="f1" x="-50" y="-18" width="100" height="36" rx="6"/><path class="f2" d="M-39-6h12V6h-12zM-21-6h12V6h-12zM-3-6H9V6H-3zM15-6h12V6H15z"/><circle class="f2" cx="38" cy="0" r="4"/>',
  routeur: '<rect class="f1" x="-40" y="-24" width="80" height="48" rx="24"/><path class="f3" d="M-22 0h14m-5-5 5 5-5 5M22 0H8m5-5-5 5 5 5M0-6v-11m-4 4 4-4 4 4M0 6v11m-4-4 4 4 4-4"/>'
};
const NOMS = { pc: "PC", switch: "Switch", routeur: "Routeur" }, NS = "http://www.w3.org/2000/svg";

export function creerLabo(racine, { jouer, ico, esc, reduit, memo }) {
  let sc, net, choisi = null, relie = false, premier = null, tables = [], tour = 0, continuer = null, H = 370;
  const faits = new Set((memo.lire("defis") || "").split(",").filter(Boolean));
  racine.innerHTML = `<a class="retour" href="#realisations" data-son="retour">${ico("gauche")}Réalisations</a>
<div class="lab-tete"><h1>Labo réseau</h1><div class="lab-onglets filtres" role="group" aria-label="Choisir un exercice"></div></div>
<div class="lab-consigne"></div>
<div class="labo"><div class="lab-outils">
<button class="btn b2" data-a="pc">Ajouter un PC</button><button class="btn b2" data-a="switch">Ajouter un switch</button><button class="btn b2" data-a="routeur">Ajouter un routeur</button><button class="btn b2" data-a="relier" aria-pressed="false">Relier</button><button class="btn b2" data-a="suppr">Supprimer</button><button class="btn b2" data-a="debut">Recommencer</button></div>
<div class="plan"><svg role="group" aria-label="Schéma du réseau"></svg><div class="legende"><span><i></i>ARP</span><span><i class="x"></i>Ping</span></div></div>
<div class="reglages"></div>
<form class="envoi"><label>Depuis<select name="src"></select></label><label>Vers<select name="dst"></select></label><label class="cx"><input type="checkbox" name="pas">Pas à pas</label><button class="btn" name="go">Lancer le ping</button></form></div>
<div class="sortie" aria-live="polite"></div><ol class="journal"></ol>`;
  const q = s => racine.querySelector(s), svg = q("svg[role=group]"), f = q(".envoi"), reg = q(".reglages");
  const L = () => svg.clientWidth || 800, X = a => 62 + a.x * (L() - 124), Y = a => 46 + a.y * (H - 136);
  const dit = (ok, titre, texte = "") => q(".sortie").innerHTML = `<div class="verdict ${ok ? "" : "ko"}"><b>${esc(titre)}</b>${texte ? `<p>${esc(texte)}</p>` : ""}</div>`;

  /* ----- Dessin ----- */
  function dessiner() {
    svg.setAttribute("viewBox", `0 0 ${L()} ${H}`);
    const fils = net.liens.map((l, i) => { const a = net.get(l.a), b = net.get(l.b); return `<line class="fil" data-l="${i}" x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}"/>`; }).join("");
    svg.innerHTML = fils + `<g class="trames"></g>` + net.appareils.map(a => {
      const t = a.type === "switch" ? [] : a.ifs.map((c, i) => (a.type === "routeur" ? `eth${i} ` : "") + (c.ip ? `${c.ip}/${c.cidr}` : "sans adresse"));
      const w = a.type === "switch" ? 60 : 48;
      return `<g class="app ${a.id === choisi ? "sel" : ""} ${a.id === premier ? "choisi" : ""}" data-id="${a.id}" tabindex="0" role="button" aria-label="${esc(a.nom)} ${esc(t.join(", "))}" transform="translate(${X(a)} ${Y(a)})"><rect class="fond" x="${-w}" y="-36" width="${w * 2}" height="70" rx="12"/>${FORMES[a.type]}<text y="52">${esc(a.nom)}</text>${t.map((x, i) => `<text class="ip" y="${72 + i * 18}">${esc(x)}</text>`).join("")}</g>`;
    }).join("");
  }
  function listes() {
    const s = f.src.value, d = f.dst.value, pcs = net.appareils.filter(a => a.type === "pc");
    f.src.innerHTML = pcs.map(a => `<option value="${a.id}">${esc(a.nom)}</option>`).join("");
    const cibles = net.appareils.flatMap(a => a.ifs.map((c, i) => ({ v: `${a.id}:${i}`, t: `${a.nom}${a.type === "routeur" ? " eth" + i : ""} (${c.ip || "sans adresse"})` })));
    f.dst.innerHTML = cibles.map(c => `<option value="${c.v}">${esc(c.t)}</option>`).join("");
    f.src.value = pcs.some(a => a.id === s) ? s : pcs[0]?.id ?? ""; f.dst.value = cibles.some(c => c.v === d) ? d : pcs[1] ? pcs[1].id + ":0" : cibles[0]?.v ?? "";
  }
  function reglages() {
    const a = net.get(choisi);
    if (!a) { reg.innerHTML = `<h3>Réglages</h3><p class="doux">Touchez un appareil pour voir et changer ses adresses. Glissez-le pour le déplacer.</p>`; return; }
    const t = tables.find(x => x.id === a.id) || { arp: {}, mac: {} };
    reg.innerHTML = `<h3>${esc(a.nom)}</h3>` + a.ifs.map((c, i) => `<fieldset>${a.type === "routeur" ? `<legend>Carte eth${i}</legend>` : ""}<div class="ligne"><label>Adresse IP<input data-k="ip" data-i="${i}" value="${esc(c.ip)}" inputmode="decimal" spellcheck="false" autocomplete="off"></label><label class="p">Masque<input data-k="cidr" data-i="${i}" type="number" min="1" max="30" value="${c.cidr}"></label></div><small data-info="${i}"></small></fieldset>`).join("")
      + (a.type === "switch" ? `<p class="doux" style="margin-bottom:14px">Un switch n'a pas besoin d'adresse IP. Il retient sur quel port se trouve chaque adresse MAC.</p>` : `<label>${a.type === "pc" ? "Passerelle" : "Route par défaut (facultatif)"}<input data-k="passerelle" value="${esc(a.passerelle)}" inputmode="decimal" spellcheck="false" autocomplete="off"></label>`) + `<div class="tables"></div>`;
    infos(a); lesTables(a, t);
  }
  function infos(a) {
    a.ifs.forEach((c, i) => { const e = erreurAdresse(c.ip, c.cidr), n = ipVersNombre(c.ip); reg.querySelector(`[data-info="${i}"]`).textContent = e ? e[0].toUpperCase() + e.slice(1) + "." : `Réseau ${nombreVersIp(reseau(n, c.cidr))}, masque ${nombreVersIp(masque(c.cidr))}`; });
  }
  function lesTables(a, t) {
    const z = reg.querySelector(".tables"); if (!z) return;
    const l = a.type === "switch" ? Object.entries(t.mac).map(([m, p]) => [m, "port " + (p + 1)]) : Object.entries(t.arp);
    z.innerHTML = `<table><thead><tr>${(a.type === "switch" ? ["Adresse MAC", "Port"] : ["Adresse IP", "Adresse MAC"]).map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${l.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("") || `<tr><td colspan="2" style="font-weight:400">${a.type === "switch" ? "Table MAC" : "Table ARP"} vide</td></tr>`}</tbody></table>`;
  }
  function tout() { dessiner(); listes(); reglages(); }

  /* ----- Actions ----- */
  function arreter() { tour++; continuer = null; f.go.textContent = "Lancer le ping"; svg.querySelector(".trames")?.replaceChildren(); svg.querySelectorAll(".actif").forEach(x => x.classList.remove("actif")); }
  function change() { arreter(); net.viderTables(); tables = net.photo(); q(".sortie").innerHTML = ""; q(".journal").innerHTML = ""; }
  function modeRelier(on) { relie = on; premier = null; q("[data-a=relier]").setAttribute("aria-pressed", on); if (on) toucher(null); }
  function toucher(id) {
    if (relie && id) {
      if (!premier) { premier = id; dessiner(); svg.querySelector(`[data-id="${id}"]`)?.focus(); return; }
      const e = net.relier(premier, id); modeRelier(false); change();
      if (e) { dit(false, "Câble impossible", e); jouer("echec"); } else jouer("clic");
      tout(); return;
    }
    choisi = id; dessiner(); reglages();
    if (relie) reg.innerHTML = `<h3>Relier</h3><p class="doux">Touchez un premier appareil, puis un deuxième.</p>`;
  }
  function ajouter(type) {
    if (net.appareils.length >= 12) return dit(false, "Schéma plein", "12 appareils maximum. Supprimez-en un pour continuer.");
    let n = 1; while (net.appareils.some(a => a.nom === NOMS[type] + n)) n++;
    const libre = [[.5, .92], [.2, .1], [.8, .1], [.33, .5], [.67, .5], [.05, .4], [.95, .4], [.2, .95], [.8, .95], [.5, .05], [.5, .6]].sort((p, r) => loin(r) - loin(p))[0];
    const a = net.ajouter(creerAppareil(type, NOMS[type] + n, { x: libre[0], y: libre[1] })); choisi = a.id; change(); tout();
  }
  const loin = ([x, y]) => Math.min(...net.appareils.map(a => Math.hypot((a.x - x) * 1.7, a.y - y)), 9);
  q(".lab-outils").onclick = e => {
    const a = e.target.closest("button")?.dataset.a; if (!a) return;
    if (a === "relier") return modeRelier(!relie);
    modeRelier(false);
    if (a === "debut") return ouvrir(sc.id, true);
    if (a === "suppr") { if (!choisi) return dit(false, "Rien à supprimer", "Touchez d'abord un appareil."); net.supprimer(choisi); choisi = null; change(); return tout(); }
    ajouter(a);
  };
  reg.oninput = e => {
    const a = net.get(choisi), k = e.target.dataset.k; if (!a || !k) return;
    const m = k === "ip" && e.target.value.match(/^\s*([\d.]+)\s*\/\s*(\d{1,2})\s*$/), i = +e.target.dataset.i;
    if (m) { a.ifs[i].ip = m[1]; a.ifs[i].cidr = +m[2]; e.target.value = m[1]; reg.querySelector(`[data-k=cidr][data-i="${i}"]`).value = m[2]; }
    else if (k === "passerelle") a.passerelle = e.target.value.trim(); else a.ifs[i][k] = k === "cidr" ? +e.target.value : e.target.value.trim();
    change(); dessiner(); listes(); infos(a); lesTables(a, { arp: {}, mac: {} });
  };

  /* ----- Déplacer avec la souris, le doigt ou le clavier ----- */
  let pris = null;
  const borne = v => Math.min(1, Math.max(0, v));
  const point = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * L() / r.width, (e.clientY - r.top) * H / r.height]; };
  svg.onpointerdown = e => { const g = e.target.closest(".app"); if (!g) { if (!relie) toucher(null); return; } const [x, y] = point(e), a = net.get(g.dataset.id); pris = { a, dx: X(a) - x, dy: Y(a) - y, x, y, bouge: false }; svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = e => { if (!pris) return; const [x, y] = point(e); if (!pris.bouge && Math.hypot(x - pris.x, y - pris.y) < 6) return; if (!pris.bouge) { pris.bouge = true; arreter(); } pris.a.x = borne((x + pris.dx - 62) / (L() - 124)); pris.a.y = borne((y + pris.dy - 46) / (H - 136)); dessiner(); };
  svg.onpointerup = () => { if (!pris) return; const p = pris; pris = null; if (!p.bouge) { jouer("clic"); toucher(p.a.id); } }; svg.onpointercancel = () => pris = null;
  svg.onkeydown = e => {
    const id = e.target.closest?.(".app")?.dataset.id; if (!id) return; const a = net.get(id), d = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06] }[e.key];
    if (d) { a.x = borne(a.x + d[0]); a.y = borne(a.y + d[1]); arreter(); dessiner(); } else if (e.key === "Enter" || e.key === " ") toucher(id); else if (e.key === "Delete") { net.supprimer(id); choisi = null; change(); tout(); e.preventDefault(); return; } else return;
    e.preventDefault(); svg.querySelector(`[data-id="${id}"]`)?.focus();
  };

  /* ----- Ping : le moteur calcule tout, puis on rejoue les étapes ----- */
  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function vague(v, type) {
    const calque = svg.querySelector(".trames"), fils = v.map(h => svg.querySelector(`[data-l="${net.liens.findIndex(l => (l.a === h.de && l.b === h.vers) || (l.b === h.de && l.a === h.vers))}"]`));
    fils.forEach(x => x?.classList.add("actif"));
    if (reduit()) await pause(450);
    else await Promise.all(v.map(h => {
      const a = net.get(h.de), b = net.get(h.vers), r = document.createElementNS(NS, "rect");
      r.setAttribute("class", "trame " + type); Object.entries({ x: -14, y: -9, width: 28, height: 18, rx: 3 }).forEach(([k, x]) => r.setAttribute(k, x)); calque.append(r);
      return r.animate([{ transform: `translate(${X(a)}px,${Y(a)}px)` }, { transform: `translate(${X(b)}px,${Y(b)}px)` }], { duration: 720, easing: "cubic-bezier(.45,0,.4,1)", fill: "both" }).finished.catch(() => { }).then(() => r.remove());
    }));
    fils.forEach(x => x?.classList.remove("actif"));
  }
  f.onsubmit = async e => {
    e.preventDefault();
    if (continuer) { const c = continuer; continuer = null; return c(); }
    arreter(); const moi = tour, [id, i] = f.dst.value.split(":"), cible = net.get(id);
    q(".journal").innerHTML = ""; q(".sortie").innerHTML = ""; modeRelier(false);
    if (!f.src.value || !cible) return dit(false, "Il manque un PC", "Ajoutez au moins deux machines.");
    if (!cible.ifs[i].ip) return dit(false, `${cible.nom} n'a pas d'adresse IP`, "Touchez-le dans le schéma pour lui en donner une."), jouer("echec");
    tables = net.photo(); dessiner();
    const r = net.ping(f.src.value, cible.ifs[i].ip), pas = f.pas.checked;
    f.go.textContent = pas ? "Étape suivante" : "Recommencer le ping";
    for (const [n, et] of r.etapes.entries()) {
      if (pas && n) { await new Promise(ok => continuer = ok); if (moi !== tour) return; }
      q(".journal").insertAdjacentHTML("beforeend", `<li><b>${et.titre}</b><span>${esc(et.texte)}</span></li>`);
      for (const v of et.vagues) { await vague(v, et.type); if (moi !== tour) return; }
      tables = et.etat; const a = net.get(choisi); if (a) lesTables(a, tables.find(x => x.id === a.id));
      if (!pas) await pause(reduit() ? 100 : 260); if (moi !== tour) return;
    }
    f.go.textContent = "Lancer le ping";
    const pcs = ["PC1", "PC2"], bon = cible.nom !== net.get(f.src.value).nom && pcs.includes(cible.nom) && pcs.includes(net.get(f.src.value).nom);
    const defaut = r.ok && sc.verifier ? (bon ? sc.verifier(net, r) : "Pour valider le défi, lancez le ping entre PC1 et PC2.") : null;
    if (!r.ok) { dit(false, r.raison, r.conseil); jouer("echec"); }
    else if (defaut) { dit(true, r.raison, defaut); jouer("reussi"); }
    else { if (sc.verifier) { faits.add(sc.id); memo.ecrire("defis", [...faits].join(",")); onglets(); } dit(true, sc.verifier ? "Défi réussi. " + r.raison : r.raison, sc.verifier ? "" : "Modifiez une adresse ou un masque pour voir ce qui change."); jouer("reussi"); }
  };

  /* ----- Choix de l'exercice ----- */
  function onglets() { q(".lab-onglets").innerHTML = SCENARIOS.map(s => `<button type="button" data-s="${s.id}" aria-pressed="${s.id === sc.id}">${s.nom}${faits.has(s.id) ? " réussi" : ""}</button>`).join(""); }
  q(".lab-onglets").onclick = e => { const s = e.target.closest("button")?.dataset.s; if (s) ouvrir(s, true); };
  function ouvrir(id, force) {
    const s = SCENARIOS.find(x => x.id === id) || sc || SCENARIOS[0];
    if (sc && s === sc && !force) return tout();
    sc = s; net = charger(s); choisi = null; modeRelier(false); change(); onglets();
    q(".lab-consigne").innerHTML = `<h2>${esc(s.titre)}</h2><p>${esc(s.consigne)}</p>${s.indice ? `<details><summary>Voir un indice</summary><p>${esc(s.indice)}</p></details>` : ""}`;
    f.src.innerHTML = f.dst.innerHTML = ""; tout();
  }
  new ResizeObserver(() => { if (net && svg.clientWidth) dessiner(); }).observe(svg);
  return { ouvrir, arreter };
}
