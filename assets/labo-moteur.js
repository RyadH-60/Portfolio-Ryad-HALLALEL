/* =====================================================================
   MOTEUR DU LABO RÉSEAU (aucun affichage ici, seulement les règles)
   - adresses IPv4 : calcul avec le masque (ET logique)
   - switch : apprend les adresses MAC et diffuse ce qu'il ne connaît pas
   - ARP : trouve l'adresse MAC à partir d'une adresse IP
   - routeur : passe d'un réseau à l'autre
   ping() renvoie { ok, raison, conseil, etapes } : l'affichage rejoue les étapes.
   ===================================================================== */
export const ipVersNombre = s => {
  const p = String(s ?? "").trim().split(".");
  if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255)) return null;
  return p.reduce((a, x) => a * 256 + +x, 0);
};
export const nombreVersIp = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
export const masque = c => c === 0 ? 0 : (0xFFFFFFFF << (32 - c)) >>> 0;
export const reseau = (ip, c) => (ip & masque(c)) >>> 0;
export const diffusion = (ip, c) => (reseau(ip, c) | ~masque(c)) >>> 0;
export const memeReseau = (a, b, c) => reseau(a, c) === reseau(b, c);

/** Vérifie une adresse de machine. Renvoie un message d'erreur, ou null si tout va bien. */
export function erreurAdresse(ipTexte, cidr) {
  const ip = ipVersNombre(ipTexte);
  if (!String(ipTexte ?? "").trim()) return "adresse IP manquante";
  if (ip === null) return `« ${ipTexte} » n'est pas une adresse IPv4 (4 nombres de 0 à 255)`;
  if (!Number.isInteger(cidr) || cidr < 1 || cidr > 30) return "le masque doit être compris entre /1 et /30";
  const a = ip >>> 24;
  if (a === 0 || a === 127 || a >= 224) return `${ipTexte} est une adresse réservée, pas une adresse de machine`;
  if (ip === reseau(ip, cidr)) return `${ipTexte}/${cidr} est l'adresse du réseau, pas celle d'une machine`;
  if (ip === diffusion(ip, cidr)) return `${ipTexte}/${cidr} est l'adresse de diffusion (broadcast), pas celle d'une machine`;
  return null;
}

export const PORTS = { pc: 1, routeur: 2, switch: 8 };
let compteur = 0;
export function creerAppareil(type, nom, plus = {}) {
  const k = ++compteur, hex = n => n.toString(16).padStart(2, "0").toUpperCase();
  const ifs = type === "switch" ? [] : Array.from({ length: PORTS[type] }, (_, i) => ({ ip: "", cidr: 24, mac: `02:00:00:00:${hex(k)}:${hex(i + 1)}`, ...(plus.ifs?.[i] || {}) }));
  return { id: "a" + k, type, nom, x: .5, y: .5, passerelle: "", arp: {}, mac: {}, ...plus, ifs };
}

export class Reseau {
  appareils = []; liens = [];
  ajouter(a) { this.appareils.push(a); return a; }
  get(id) { return this.appareils.find(a => a.id === id); }
  supprimer(id) { this.appareils = this.appareils.filter(a => a.id !== id); this.liens = this.liens.filter(l => l.a !== id && l.b !== id); this.viderTables(); }
  viderTables() { this.appareils.forEach(a => { a.arp = {}; a.mac = {}; }); }
  portLibre(a) { for (let p = 0; p < PORTS[a.type]; p++) if (!this.lienSur(a.id, p)) return p; return -1; }
  lienSur(id, port) { return this.liens.find(l => (l.a === id && l.pa === port) || (l.b === id && l.pb === port)); }

  /** Relie deux appareils. Renvoie un message si c'est impossible. */
  relier(ida, idb) {
    const a = this.get(ida), b = this.get(idb);
    if (a === b) return "Choisissez deux appareils différents.";
    if (this.liens.some(l => (l.a === ida && l.b === idb) || (l.a === idb && l.b === ida))) return `${a.nom} et ${b.nom} sont déjà reliés.`;
    const pa = this.portLibre(a), pb = this.portLibre(b);
    if (pa < 0 || pb < 0) return `${(pa < 0 ? a : b).nom} n'a plus de port libre.`;
    if (a.type === "switch" && b.type === "switch" && this.switchsRelies(ida, idb)) return "Ce câble créerait une boucle entre les switchs : les diffusions tourneraient sans fin.";
    this.liens.push({ a: ida, b: idb, pa, pb }); this.viderTables();
    return null;
  }
  switchsRelies(x, y) {
    const vus = new Set([x]), file = [x];
    while (file.length) {
      const c = file.shift();
      for (const l of this.liens) {
        const o = l.a === c ? l.b : l.b === c ? l.a : null;
        if (!o || vus.has(o) || this.get(o).type !== "switch") continue;
        if (o === y) return true;
        vus.add(o); file.push(o);
      }
    }
    return false;
  }

  /** Envoie une trame depuis un port. Renvoie les machines qui la reçoivent. */
  envoyer(etape, dep, port, trame) {
    const recus = [], vus = new Set(); let front = [{ app: dep, port }];
    while (front.length) {
      const vague = [], suite = [];
      for (const { app, port } of front) {
        const l = this.lienSur(app.id, port); if (!l) continue;
        const ici = l.a === app.id, dest = this.get(ici ? l.b : l.a), entree = ici ? l.pb : l.pa;
        vague.push({ de: app.id, vers: dest.id });
        if (dest.type !== "switch") { recus.push({ app: dest, port: entree }); continue; }
        if (vus.has(dest.id)) continue; vus.add(dest.id);
        dest.mac[trame.src] = entree;                                   // le switch apprend l'expéditeur
        const connu = trame.dst === "FF" ? undefined : dest.mac[trame.dst];
        if (connu !== undefined) { if (connu !== entree) suite.push({ app: dest, port: connu }); }
        else for (let p = 0; p < PORTS.switch; p++) if (p !== entree && this.lienSur(dest.id, p)) suite.push({ app: dest, port: p });
      }
      if (vague.length) etape.vagues.push(vague);
      front = suite;
    }
    return recus;
  }
  photo() { return this.appareils.map(a => ({ id: a.id, arp: { ...a.arp }, mac: { ...a.mac } })); }

  ping(idSrc, ipDest) {
    const etapes = [], src = this.get(idSrc);
    const echec = (raison, conseil) => ({ ok: false, raison, conseil, etapes });
    const e0 = erreurAdresse(src.ifs[0].ip, src.ifs[0].cidr);
    if (e0) return echec(`${src.nom} : ${e0}.`, `Corrigez l'adresse de ${src.nom}.`);
    const d = ipVersNombre(ipDest);
    if (d === null) return echec("L'adresse de destination n'est pas valide.", "Choisissez une machine qui a une adresse IP.");
    if (d === ipVersNombre(src.ifs[0].ip)) return { ok: true, raison: `${src.nom} se répond à lui-même, sans utiliser le câble.`, etapes, routeurs: 0 };
    const aller = this.acheminer(etapes, src, src.ifs[0].ip, ipDest, "Demande");
    if (!aller.ok) return echec(aller.raison, aller.conseil);
    const retour = this.acheminer(etapes, aller.arrivee, ipDest, src.ifs[0].ip, "Réponse");
    if (!retour.ok) return echec(`La demande arrive bien à ${aller.arrivee.nom}, mais la réponse ne revient pas. ${retour.raison}`, retour.conseil);
    return { ok: true, raison: `${aller.arrivee.nom} (${ipDest}) a répondu.`, etapes, routeurs: aller.routeurs };
  }

  /** Transporte un paquet jusqu'à l'adresse ipDest, de routeur en routeur. */
  acheminer(etapes, dep, ipSrc, ipDest, quoi) {
    const d = ipVersNombre(ipDest), non = (raison, conseil) => ({ ok: false, raison, conseil });
    let ici = dep, routeurs = 0;
    for (let ttl = 16; ttl > 0; ttl--) {
      // 1. Sur quelle carte sortir, et vers quelle adresse ?
      let carte = -1, suivant = ipDest;
      const cartes = ici.ifs.map((f, i) => ({ f, i, n: ipVersNombre(f.ip) })).filter(c => !erreurAdresse(c.f.ip, c.f.cidr));
      const directe = cartes.filter(c => memeReseau(c.n, d, c.f.cidr)).sort((x, y) => y.f.cidr - x.f.cidr)[0];
      if (directe) {
        carte = directe.i;
        if (d === reseau(d, directe.f.cidr) || d === diffusion(d, directe.f.cidr)) return non(`Pour ${ici.nom} (/${directe.f.cidr}), ${ipDest} est une adresse de réseau ou de diffusion.`, "Vérifiez les masques : toutes les machines d'un réseau doivent avoir le même.");
      } else {
        const g = ipVersNombre(ici.passerelle), de = ici.type === "pc" ? `${ici.nom} (${ici.ifs[0].ip}/${ici.ifs[0].cidr})` : ici.nom;
        if (!String(ici.passerelle).trim()) return ici.type === "pc"
          ? non(`${ipDest} est dans un autre réseau que ${de}, et ${ici.nom} n'a pas de passerelle.`, `Mettez les deux machines dans le même réseau, ou donnez à ${ici.nom} l'adresse du routeur comme passerelle.`)
          : non(`${ici.nom} ne connaît aucun chemin vers ${ipDest}.`, `Donnez à une carte de ${ici.nom} une adresse dans ce réseau, ou une route par défaut.`);
        const sortie = g === null ? null : cartes.find(c => memeReseau(c.n, g, c.f.cidr));
        if (!sortie) return non(`La passerelle de ${ici.nom} (${ici.passerelle}) n'est pas dans son réseau : il ne peut pas la joindre.`, "La passerelle doit être l'adresse du routeur située dans le même réseau que la machine.");
        if (cartes.some(c => c.n === g)) return non(`${ici.nom} a sa propre adresse comme passerelle.`, "Indiquez l'adresse du routeur.");
        carte = sortie.i; suivant = ici.passerelle.trim();
      }
      const f = ici.ifs[carte];
      if (!this.lienSur(ici.id, carte)) return non(`${ici.nom}${ici.type === "routeur" ? ` (eth${carte})` : ""} n'est pas branché.`, "Ajoutez un câble avec « Relier ».");

      // 2. ARP : quelle est l'adresse MAC de cette adresse IP ?
      if (!ici.arp[suivant]) {
        const q = { type: "arp", titre: "Requête ARP", texte: `${ici.nom} demande à tout son réseau : « Qui a l'adresse ${suivant} ? »`, vagues: [] };
        const recus = this.envoyer(q, ici, carte, { src: f.mac, dst: "FF" });
        const oui = recus.filter(r => r.app.ifs[r.port].ip.trim() === suivant && !erreurAdresse(suivant, r.app.ifs[r.port].cidr));
        oui.forEach(r => { r.app.arp[f.ip.trim()] = f.mac; });
        q.etat = this.photo(); etapes.push(q);
        if (!oui.length) {
          const existe = this.appareils.find(a => a.ifs.some(c => c.ip.trim() === suivant));
          return suivant !== ipDest
            ? non(`Personne ne répond à l'adresse de la passerelle ${suivant}.`, "Vérifiez l'adresse du routeur et le câble qui mène à lui.")
            : existe ? non(`${existe.nom} a bien l'adresse ${suivant}, mais il n'est pas relié au même réseau que ${ici.nom}.`, "Vérifiez les câbles, ou passez par un routeur avec deux réseaux différents.")
              : non(`Aucune machine n'a l'adresse ${suivant}.`, "Vérifiez l'adresse de destination.");
        }
        if (oui.length > 1) return non(`Deux appareils ont la même adresse ${suivant} : ${oui.map(r => r.app.nom).join(" et ")}.`, "Chaque adresse IP doit être unique dans un réseau.");
        const r = oui[0], mac = r.app.ifs[r.port].mac;
        const p = { type: "arp", titre: "Réponse ARP", texte: `${r.app.nom} répond : « C'est moi, mon adresse MAC est ${mac}. »`, vagues: [] };
        this.envoyer(p, r.app, r.port, { src: mac, dst: f.mac });
        ici.arp[suivant] = mac; p.etat = this.photo(); etapes.push(p);
      }

      // 3. Envoi du paquet vers cette adresse MAC
      const m = { type: "icmp", titre: quoi, texte: `${ici.nom} envoie le paquet ${ipSrc} vers ${ipDest}${suivant !== ipDest ? `, en passant par la passerelle ${suivant}` : ""}.`, vagues: [] };
      const arrive = this.envoyer(m, ici, carte, { src: f.mac, dst: ici.arp[suivant] }).find(r => r.app.ifs[r.port].mac === ici.arp[suivant]);
      m.etat = this.photo(); etapes.push(m);
      if (!arrive) return non(`Le paquet n'arrive pas à ${suivant}.`, "Vérifiez les câbles.");
      if (arrive.app.ifs.some(c => c.ip.trim() === ipDest)) return { ok: true, arrivee: arrive.app, routeurs };
      if (arrive.app.type !== "routeur") return non(`${arrive.app.nom} reçoit le paquet mais n'est pas un routeur : il l'ignore.`, "La passerelle doit être un routeur.");
      ici = arrive.app; routeurs++;
    }
    return non("Le paquet tourne en rond entre les routeurs (durée de vie TTL épuisée).", "Vérifiez les routes par défaut des routeurs.");
  }
}

/* ---------- Les 3 défis ---------- */
const pc = (nom, ip, cidr, x, y, passerelle = "") => ({ type: "pc", nom, x, y, passerelle, ifs: [{ ip, cidr }] });
const sw = (nom, x, y) => ({ type: "switch", nom, x, y });
const rt = (nom, x, y, a, b) => ({ type: "routeur", nom, x, y, ifs: [{ ip: a[0], cidr: a[1] }, { ip: b[0], cidr: b[1] }] });
export const SCENARIOS = [
  { id: "libre", nom: "Libre", titre: "Construisez votre réseau", consigne: "Cet exemple marche déjà. Lancez le ping, puis modifiez ce que vous voulez.",
    app: [pc("PC1", "192.168.1.10", 24, .16, .68), sw("Switch1", .5, .34), pc("PC2", "192.168.1.20", 24, .84, .68)], liens: [[0, 1], [2, 1]] },
  { id: "d1", nom: "Défi 1", titre: "Défi 1 : même réseau", consigne: "PC1 ne joint pas PC2. Corrigez une adresse, sans ajouter de routeur.",
    indice: "Avec un masque /24, les trois premiers nombres doivent être identiques.",
    app: [pc("PC1", "192.168.1.10", 24, .16, .68), sw("Switch1", .5, .34), pc("PC2", "192.168.2.20", 24, .84, .68)], liens: [[0, 1], [2, 1]],
    verifier: (n, r) => n.appareils.some(a => a.type === "routeur") ? "Le ping passe, mais la consigne demande de ne pas utiliser de routeur." : null },
  { id: "d2", nom: "Défi 2", titre: "Défi 2 : sortir du réseau", consigne: "PC1 et PC2 sont dans deux réseaux différents. Réglez les passerelles pour que le ping passe par le routeur.",
    indice: "La passerelle d'un PC est l'adresse du routeur qui se trouve dans le même réseau que lui. Pensez aussi au retour.",
    app: [pc("PC1", "192.168.1.10", 24, .14, .7, "192.168.1.254"), rt("Routeur1", .5, .34, ["192.168.1.1", 24], ["10.0.0.1", 8]), pc("PC2", "10.0.0.20", 8, .86, .7)], liens: [[0, 1], [2, 1]],
    verifier: (n, r) => r.routeurs < 1 ? "Le ping passe, mais sans traverser le routeur : les deux PC doivent rester dans des réseaux différents." : null },
  { id: "d3", nom: "Défi 3", titre: "Défi 3 : découper un réseau", consigne: "Découpez 192.168.10.0/24 en réseaux /26. PC1 va dans le premier, PC2 dans le deuxième. Le routeur prend la dernière adresse utilisable de chacun.",
    indice: "Un /26 contient 64 adresses. Le premier réseau va de .0 à .63 : sa dernière adresse utilisable est .62.",
    app: [pc("PC1", "", 24, .14, .7), rt("Routeur1", .5, .34, ["", 24], ["", 24]), pc("PC2", "", 24, .86, .7)], liens: [[0, 1], [2, 1]],
    verifier: (n, r) => {
      const t = x => n.appareils.find(a => a.nom === x), a = t("PC1"), b = t("PC2"), R = t("Routeur1");
      if (!a || !b || !R) return "Gardez PC1, PC2 et Routeur1 dans le schéma.";
      const dans = (m, base) => m.cidr === 26 && reseau(ipVersNombre(m.ip), 26) === ipVersNombre(base);
      if (!dans(a.ifs[0], "192.168.10.0")) return "PC1 doit être dans 192.168.10.0/26.";
      if (!dans(b.ifs[0], "192.168.10.64")) return "PC2 doit être dans 192.168.10.64/26.";
      if (!["192.168.10.62", "192.168.10.126"].every(ip => R.ifs.some(c => c.ip.trim() === ip && c.cidr === 26))) return "Le ping passe, mais le routeur n'a pas la dernière adresse utilisable de chaque réseau.";
      return null;
    } }
];
export function charger(s) {
  const n = new Reseau(), l = s.app.map(a => { const { type, nom, ...plus } = a; return n.ajouter(creerAppareil(type, nom, structuredClone(plus))); });
  s.liens.forEach(([a, b]) => n.relier(l[a].id, l[b].id));
  return n;
}
