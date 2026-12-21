/* Mentions légales : les informations de l'éditeur, lues au moment de la construction.

   Elles ne sont jamais dans le code : elles se remplissent dans Netlify (Environment
   variables), au même endroit que la clé de l'assistant. Une information absente
   s'affiche « À compléter » sur la page et sort en avertissement dans le journal de
   construction ; rien n'est inventé.

   EDITEUR_NOM        Prénom et nom, ou nom de la société
   EDITEUR_STATUT     « EI », « SAS au capital de 1 000 € », « particulier »…
   EDITEUR_SIREN      Numéro d'entreprise (inutile si le statut est « particulier »)
   EDITEUR_ADRESSE    Adresse complète sur une ligne
   EDITEUR_TELEPHONE
   EDITEUR_EMAIL
   EDITEUR_DIRECTEUR  Seulement pour une société : la personne qui la représente
   EDITEUR_TVA        Facultatif : numéro de TVA intracommunautaire */
import type { Plugin } from "vite";

type Env = Record<string, string | undefined>;
const REPERE = "<!--editeur-->";
const SOCIETE = /(^|[^\p{L}])(SAS|SASU|SARL|EURL|SA|SCI|SNC|SCOP|société|association|capital)(?!\p{L})/iu;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Nom ou adresse : apostrophe courbe, et rien ne sépare « 69000 Lyon » ni « bâtiment B » en fin de ligne. */
const texte = (s: string) => esc(s.replace(/'/g, "’").replace(/(\d)\s+(?=\S)/g, "$1\u00a0").replace(/ (?=\p{Lu}(?!\p{L}))/gu, "\u00a0"));
/** Un numéro ne se coupe pas en fin de ligne. */
const solid = (s: string) => esc(s).replace(/\s+/g, "&nbsp;");

export function editeur(env: Env): { html: string; manque: string[] } {
  const manque: string[] = [];
  const lu = (nom: string) => (env["EDITEUR_" + nom] ?? "").trim().replace(/\s+/g, " ");
  const champ = (nom: string, forme: (v: string) => string = texte) => {
    const v = lu(nom);
    if (v) return forme(v);
    manque.push("EDITEUR_" + nom);
    return `<span class="manque">À compléter</span>`;
  };

  // « Micro-entrepreneur » est un régime fiscal : la mention légale à côté du nom est « EI ».
  const statut = lu("STATUT").replace(/^(micro|auto)[- ]?entrepr\S*$/i, "EI");
  const particulier = /^particulier/i.test(statut);
  const societe = SOCIETE.test(statut);
  const lignes: [string, string][] = [];

  // Le statut suit le nom, comme la loi le demande à un entrepreneur individuel (« Prénom Nom, EI »).
  const nom = champ("NOM");
  if (!statut) manque.push("EDITEUR_STATUT");
  lignes.push(["Nom", statut && !particulier && lu("NOM") ? `${nom}, ${texte(statut)}` : nom]);
  if (particulier) lignes.push(["Statut", "Particulier"]);
  else {
    const siren = champ("SIREN", (v) => {
      const n = v.replace(/\s/g, "");
      return solid(/^\d{9}$/.test(n) ? n.replace(/(\d{3})(?=\d)/g, "$1 ") : v);
    });
    const tva = lu("TVA");
    lignes.push(["Numéro SIREN", siren + (tva ? `<br />TVA&nbsp;${solid(tva)}` : "")]);
  }
  lignes.push([societe ? "Siège social" : "Adresse", champ("ADRESSE")]);
  // Une personne qui édite seule est aussi le directeur de la publication ; une société doit en nommer un.
  lignes.push(["Directeur de la publication", lu("DIRECTEUR") || societe ? champ("DIRECTEUR") : lu("NOM") ? texte(lu("NOM")) : `<span class="manque">À compléter</span>`]);
  lignes.push(["Téléphone", champ("TELEPHONE", (v) => `<a href="tel:${esc(v.replace(/[^\d+]/g, ""))}">${solid(v)}</a>`)]);
  lignes.push(["Adresse électronique", champ("EMAIL", (v) => (/^[^\s@]+@[^\s@]+$/.test(v) ? `<a href="mailto:${esc(encodeURI(v))}">${esc(v).replace(/[@.]/g, "<wbr />$&")}</a>` : esc(v)))]);

  return { html: lignes.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join("\n              "), manque };
}

export function legal(env: Env): Plugin {
  let manque: string[] = [];
  return {
    name: "orbe-mentions-legales",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        if (!html.includes(REPERE)) return html;
        const e = editeur(env);
        manque = e.manque;
        // Fonction, et non texte : un « $ » dans une valeur resterait un simple « $ ».
        return html.replace(REPERE, () => e.html);
      },
    },
    closeBundle() {
      if (manque.length) this.warn(`Mentions légales incomplètes, à remplir dans Netlify avant l'ouverture au public : ${manque.join(", ")}`);
    },
  };
}
