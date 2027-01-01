// Gabarits des pages. Chaque page reçoit h (les aides définies dans build.js) et renvoie du HTML.
const c = require('./contenu');
const { entreprise: e, prestations, types, realisations, mois, etapes, questions, equipe } = c;
const abreges = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const enListe = (l) => l.map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x)).join(', ') + '.';

const appel = (h, cls = '') => `<a class="tel ${cls}" href="tel:${e.telephoneLien}" aria-label="Appeler le ${e.telephone}">${h.icone('phone')}<span>${e.telephone}</span></a>`;
const devis = (h, cls = '') => `<a class="btn ${cls}" href="${h.lien('devis')}">Demander un devis</a>`;

const faq = () => questions.map(([q, r]) => `
      <details>
        <summary><h3>${q}</h3><span class="plus" aria-hidden="true"></span></summary>
        <p>${r}</p>
      </details>`).join('');

const comparateur = (h) => `
      <div class="comparateur" data-comparateur style="--x:52">
        ${h.photo('apres', { alt: 'Après : terrasse claire, pelouse neuve, bouleau et massif de lavandes devant la même maison', sizes: '(min-width:1000px) 820px, 100vw' })}
        <div class="avant">${h.photo('avant', { alt: 'Avant : dalle de béton fissurée, pelouse pelée, haie envahissante et tas de gravats', sizes: '(min-width:1000px) 820px, 100vw' })}</div>
        <input type="range" id="comparateur" min="0" max="100" value="52" aria-label="Comparer le jardin avant et après les travaux" aria-valuetext="52 % de la photo avant">
        <span class="poignee" aria-hidden="true">${h.icone('caret-left', 'bold')}${h.icone('caret-right', 'bold')}</span>
      </div>
      <div class="legende-comparateur" aria-hidden="true"><span>Avant</span><span>Après</span></div>`;

const carte = (h, r, o = {}) => `
      <a class="chantier ${o.cls || ''}" href="${h.lien(r.id)}" data-types="${r.types.join(' ')}">
        <figure>${h.photo(r.photo, { alt: r.alt, sizes: o.sizes || '(min-width:1000px) 600px, 100vw' })}</figure>
        <h3>${r.titre}</h3>
        <p>${r.resume}</p>
      </a>`;

const accueil = (h) => {
  const phares = ['jardin-en-terrasses', 'jardin-sec', 'cour-de-ville'].map((id) => realisations.find((r) => r.id === id));
  return `
  <section class="ouverture" data-ouverture>
    ${h.photo('jardin', { alt: realisations.find((r) => r.photo === 'jardin').alt, sizes: '100vw', prioritaire: true })}
    <div class="panneau">
      <h1>Votre jardin, du plan à la taille des haies.</h1>
      <p>Une seule équipe conçoit, construit et entretient les jardins de particuliers, à ${e.ville} et 30 km autour.</p>
      <div class="actions">${devis(h)}<a class="btn clair" href="${h.lien('realisations')}">Voir les réalisations</a></div>
    </div>
  </section>

  <section class="bande avant-apres">
    <div class="large grille-comparateur">
      <div>${comparateur(h)}</div>
      <div class="texte">
        <h2>Le même jardin, six semaines plus tard.</h2>
        <p>À Pont-Mévrin, une dalle fissurée et une pelouse pelée ont laissé place à une terrasse, un muret et de vrais massifs. Faites glisser le curseur.</p>
        <a class="fleche" href="${h.lien('pavillon')}">Lire l’histoire de ce chantier ${h.icone('arrow-right')}</a>
      </div>
    </div>
  </section>

  <section class="bande lichen">
    <div class="large">
      <h2>Ce que nous faisons</h2>
      <ul class="index-prestations" data-index>
        ${prestations.map((p, i) => `<li${i === 1 ? ' class="actif"' : ''}>
          <a href="${h.lien('prestations', p.id)}"><span class="nom">${p.nom}</span><span class="resume">${p.resume}</span></a>
          <div class="vue">${h.photo(p.photo, { alt: '', sizes: '(min-width:1000px) 560px, 96px' })}</div>
        </li>`).join('\n        ')}
      </ul>
    </div>
  </section>

  <section class="bande">
    <div class="large">
      <h2>Trois jardins récents</h2>
      <div class="trio">${carte(h, phares[0], { cls: 'a', sizes: '(min-width:1000px) 720px, 100vw' })}${carte(h, phares[1], { cls: 'b', sizes: '(min-width:1000px) 720px, 100vw' })}${carte(h, phares[2], { cls: 'c', sizes: '(min-width:1000px) 480px, 100vw' })}
      </div>
      <a class="fleche" href="${h.lien('realisations')}">Voir les réalisations ${h.icone('arrow-right')}</a>
    </div>
  </section>

  <section class="bande lichen calendrier" data-calendrier>
    <div class="large">
      <h2>Que faire au jardin ce mois-ci ?</h2>
      <div class="mois" role="tablist" aria-label="Mois de l’année">
        ${mois.map(([m], i) => `<button type="button" role="tab" id="onglet-${i}" aria-controls="mois-${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}" aria-label="${m}">${abreges[i]}</button>`).join('')}
      </div>
      ${mois.map(([m, taches, conseil], i) => `<div class="feuille" role="tabpanel" id="mois-${i}" aria-labelledby="onglet-${i}" tabindex="0"${i ? ' hidden' : ''}>
        <h3>${m}</h3>
        <ul>${taches.map((t) => `<li>${t}</li>`).join('')}</ul>
        <p>${conseil}</p>
      </div>`).join('\n      ')}
    </div>
  </section>

  <section class="bande">
    <div class="large methode">
      <figure>${h.photo('plan', { alt: prestations[0].alt, sizes: '(min-width:1000px) 560px, 100vw' })}</figure>
      <div>
        <h2>Comment se passe un chantier</h2>
        <ol>${etapes.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>
      </div>
    </div>
  </section>

  <section class="bande lichen">
    <div class="large faq">
      <h2>Les questions que l’on nous pose</h2>
      <div>${faq()}
      </div>
    </div>
  </section>`;
};

const pagePrestations = (h) => {
  const p = Object.fromEntries(prestations.map((x) => [x.id, x]));
  const points = (l) => `<ul class="points">${l.map((t) => `<li>${h.icone('check', 'bold')}<span>${t}</span></li>`).join('')}</ul>`;
  return `
  <section class="tete">
    <div class="large">
      <h1>Nos prestations</h1>
      <p>Confiez-nous un jardin entier ou une seule étape. Dans tous les cas, le prix est écrit avant le début des travaux.</p>
      <nav class="sommaire" aria-label="Prestations">${prestations.map((x) => `<a href="${h.lien('prestations', x.id)}">${x.nom}</a>`).join('')}</nav>
    </div>
  </section>

  <section class="bande serre" id="${p.conception.id}">
    <div class="large duo">
      <figure>${h.photo('plan', { alt: p.conception.alt, sizes: '(min-width:1000px) 600px, 100vw' })}</figure>
      <div><h2>${p.conception.nom}</h2><p>${p.conception.texte}</p>${points(p.conception.points)}</div>
    </div>
  </section>

  <section class="bande lichen" id="${p.terrasses.id}">
    <div class="large">
      <figure class="panorama">${h.photo('chantier', { alt: p.terrasses.alt, sizes: '(min-width:1280px) 1240px, 100vw' })}</figure>
      <div class="sous-panorama">
        <div><h2>${p.terrasses.nom}</h2><p>${p.terrasses.texte}</p></div>
        <dl class="materiaux">${p.terrasses.materiaux.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
      </div>
    </div>
  </section>

  <section class="bande" id="${p.plantations.id}">
    <div class="large duo inverse">
      <figure>${h.photo('massif', { alt: p.plantations.alt, sizes: '(min-width:1000px) 600px, 100vw' })}</figure>
      <div><h2>${p.plantations.nom}</h2><p>${p.plantations.texte}</p>${points(p.plantations.points)}</div>
    </div>
  </section>

  <section class="bande serre" id="${p.clotures.id}">
    <div class="large">
      <div class="paire">
        <figure>${h.photo('pente', { alt: p.clotures.alt, sizes: '(min-width:700px) 60vw, 100vw' })}</figure>
        <figure>${h.photo('allee', { alt: 'Portillon en acier bleu nuit ouvrant sur une allée pavée', sizes: '(min-width:700px) 40vw, 100vw' })}</figure>
      </div>
      <div class="sous-panorama"><div><h2>${p.clotures.nom}</h2><p>${p.clotures.texte}</p></div>${points(p.clotures.points)}</div>
    </div>
  </section>

  <section class="bande lichen" id="${p.entretien.id}">
    <div class="large">
      <div class="entretien">
        <div><h2>${p.entretien.nom}</h2><p>${p.entretien.texte}</p>
          <p class="note"><strong>Crédit d’impôt.</strong> Les petits travaux de jardinage peuvent ouvrir droit à un crédit d’impôt de 50 %, dans la limite de 5 000 € de dépenses par an et par foyer, sous conditions.</p></div>
        <figure>${h.photo('taille', { alt: p.entretien.alt, sizes: '(min-width:1000px) 560px, 100vw' })}</figure>
      </div>
      <dl class="saisons">${p.entretien.saisons.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
    </div>
  </section>`;
};

const pageRealisations = (h) => `
  <section class="tete">
    <div class="large">
      <h1>Nos réalisations</h1>
      <p>Des petites cours, des grands terrains, des jardins qui n’avaient pas bougé depuis trente ans.</p>
      <div class="filtres" role="group" aria-label="Filtrer les réalisations" data-filtres>
        <button type="button" data-type="" aria-pressed="true">Tout voir</button>
        ${types.map(([id, n]) => `<button type="button" data-type="${id}" aria-pressed="false">${n}</button>`).join('')}
      </div>
      <p class="compte" role="status" data-compte>${realisations.length} réalisations</p>
    </div>
  </section>
  <section class="bande serre sans-haut">
    <div class="large galerie" data-galerie>${realisations.map((r) => carte(h, r, { sizes: '(min-width:1000px) 1240px, 100vw' })).join('')}
    </div>
  </section>`;

const pageChantier = (h, r) => {
  const suivant = realisations[(realisations.indexOf(r) + 1) % realisations.length];
  return `
  <article>
    <header class="tete chantier-tete">
      <div class="large">
        <a class="fleche retour" href="${h.lien('realisations')}">${h.icone('arrow-left')} Toutes les réalisations</a>
        <h1>${r.titre}</h1>
        <p>${r.resume}</p>
      </div>
    </header>
    <div class="large fiche${r.photo === 'cour' ? ' portrait' : ''}">
      <div class="visuel">${r.avant ? comparateur(h).replaceAll('id="comparateur"', 'id="comparateur-chantier"') : `<figure>${h.photo(r.photo, { alt: r.alt, sizes: '(min-width:1280px) 1240px, 100vw', prioritaire: h.statique })}</figure>`}</div>
      <div class="recit">
        <h2>La demande</h2><p>${r.demande}</p>
        <h2>Ce que nous avons fait</h2><p>${r.reponse}</p>
      </div>
      <div class="donnees">
        <dl><div><dt>Lieu</dt><dd>${r.lieu}</dd></div>${r.faits.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
        <h2>Les plantes</h2>
        <p>${enListe(r.plantes)}</p>
      </div>
    </div>
    <div class="bande lichen suivant"><div class="large"><a href="${h.lien(suivant.id)}">
      <span><small>Réalisation suivante</small><strong>${suivant.titre}</strong></span>
      ${h.photo(suivant.photo, { alt: '', sizes: '320px' })}</a></div></div>
  </article>`;
};

const pageEntreprise = (h) => `
  <section class="tete">
    <div class="large">
      <h1>Quatre personnes, un seul camion vert.</h1>
      <p>Ceux qui dessinent votre jardin sont ceux qui le plantent. Vous savez toujours à qui parler.</p>
    </div>
  </section>
  <figure class="large panorama depot">${h.photo('depot', { alt: 'Le dépôt de l’entreprise un matin d’hiver : camion vert, brouette, arbres en motte et grange en pierre', sizes: '(min-width:1280px) 1240px, 100vw' })}</figure>
  <section class="bande">
    <div class="large equipe">
      <h2>Qui fait quoi</h2>
      <ul>${equipe.map(([n, r]) => `<li><strong>${n}</strong><span>${r}</span></li>`).join('')}</ul>
    </div>
  </section>
  <section class="bande lichen">
    <div class="large engagements">
      <h2>Ce à quoi nous nous tenons</h2>
      <div>
        <p><strong>Un prix écrit.</strong> Chaque ligne du devis correspond à un travail précis. Rien ne s’ajoute sans votre accord signé.</p>
        <p><strong>Un chantier propre.</strong> Les outils sont rangés et le passage est dégagé chaque soir. Les déchets partent avec nous.</p>
        <p><strong>Des plantes garanties un an.</strong> Si l’une d’elles ne reprend pas malgré un arrosage normal, nous la remplaçons.</p>
        <p><strong>Des matériaux proches.</strong> Nous réemployons la pierre du terrain dès que possible et achetons nos arbres en pépinière.</p>
      </div>
    </div>
  </section>
  <section class="bande">
    <div class="large zone">
      <figure>${h.photo('sec', { alt: 'Jardin de gravier et de graminées devant une maison en pierre, avec les collines à l’horizon', sizes: '(min-width:1000px) 560px, 100vw' })}</figure>
      <div>
        <h2>Où nous travaillons</h2>
        <p>À ${e.ville} et dans un rayon de 30 km. Votre commune n’est pas dans la liste ? Appelez, nous vous dirons si c’est possible.</p>
        <p class="communes">${e.communes.join(', ')}.</p>
        <p class="contact-ligne">${appel(h)}</p>
      </div>
    </div>
  </section>`;

const champ = (h, { id, label, aide, html, large }) => `
          <div class="champ${large ? ' large-champ' : ''}">
            <label for="${id}">${label}</label>${aide ? `<span class="aide" id="${id}-aide">${aide}</span>` : ''}
            ${html}
            <p class="erreur" id="${id}-erreur" hidden>${h.icone('warning-circle', 'fill')}<span></span></p>
          </div>`;

const pageDevis = (h) => `
  <section class="tete">
    <div class="large">
      <h1>Parlez-nous de votre jardin</h1>
      <p>Trois minutes suffisent. Nous vous rappelons sous deux jours ouvrés pour fixer une visite, gratuite.</p>
    </div>
  </section>
  <section class="bande serre sans-haut">
    <div class="large devis">
      <div>
      <form id="formulaire-devis" novalidate data-formulaire>
        <p class="aide">Seuls les champs marqués « facultatif » peuvent rester vides.</p>
        <fieldset>
          <legend>Votre projet</legend>
          <div class="champ large-champ" role="group" aria-labelledby="titre-travaux" aria-describedby="travaux-erreur">
            <span class="etiquette" id="titre-travaux">De quoi avez-vous besoin ? <span class="aide">Plusieurs choix possibles</span></span>
            <div class="choix">${prestations.map((p) => `<label><input type="checkbox" name="travaux" id="travaux-${p.id}" value="${p.nom}"><span>${p.nom}</span></label>`).join('')}</div>
            <p class="erreur" id="travaux-erreur" hidden>${h.icone('warning-circle', 'fill')}<span></span></p>
          </div>${champ(h, { id: 'surface', label: 'Surface approximative', html: `<div class="liste"><select id="surface" name="surface" aria-describedby="surface-erreur"><option value="">Choisir…</option><option>Moins de 50 m²</option><option>De 50 à 200 m²</option><option>De 200 à 500 m²</option><option>Plus de 500 m²</option><option>Je ne sais pas</option></select>${h.icone('caret-down', 'bold')}</div>` })}${champ(h, { id: 'delai', label: 'Quand voudriez-vous commencer ?', html: `<div class="liste"><select id="delai" name="delai" aria-describedby="delai-erreur"><option value="">Choisir…</option><option>Dès que possible</option><option>Dans les trois mois</option><option>Dans l’année</option><option>Je me renseigne</option></select>${h.icone('caret-down', 'bold')}</div>` })}${champ(h, { id: 'message', large: true, label: 'Décrivez votre projet', aide: 'L’état du jardin, ce que vous aimeriez, ce qui vous gêne aujourd’hui.', html: '<textarea id="message" name="message" rows="5" aria-describedby="message-aide message-erreur"></textarea>' })}${champ(h, { id: 'photos', large: true, label: 'Photos du jardin (facultatif)', aide: 'Jusqu’à 6 images. Une vue d’ensemble depuis la maison aide beaucoup.', html: `<div class="depot-photos">${h.icone('camera')}<span>Choisir des photos</span><input type="file" id="photos" name="photos" accept="image/*" multiple aria-describedby="photos-aide photos-erreur"></div><ul class="apercus" data-apercus></ul>` })}
        </fieldset>
        <fieldset>
          <legend>Vos coordonnées</legend>${champ(h, { id: 'nom', label: 'Nom et prénom', html: '<input id="nom" name="nom" type="text" autocomplete="name" aria-describedby="nom-erreur">' })}${champ(h, { id: 'codepostal', label: 'Code postal du jardin', html: '<input id="codepostal" name="codepostal" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5" aria-describedby="codepostal-erreur">' })}${champ(h, { id: 'telephone', label: 'Téléphone', html: '<input id="telephone" name="telephone" type="tel" inputmode="tel" autocomplete="tel" aria-describedby="telephone-erreur">' })}${champ(h, { id: 'email', label: 'E-mail', html: '<input id="email" name="email" type="email" inputmode="email" autocomplete="email" spellcheck="false" aria-describedby="email-erreur">' })}
          <div class="champ large-champ">
            <div class="choix accord"><label><input type="checkbox" id="accord" name="accord" aria-describedby="accord-erreur"><span>J’accepte que ces informations servent à répondre à ma demande. Voir la <a href="${h.lien('mentions-legales', 'confidentialite')}">politique de confidentialité</a>.</span></label></div>
            <p class="erreur" id="accord-erreur" hidden>${h.icone('warning-circle', 'fill')}<span></span></p>
          </div>
        </fieldset>
        <button class="btn" type="submit">Envoyer ma demande</button>
      </form>
      <div class="merci" id="merci" tabindex="-1" hidden>
        <h2>Merci <span data-prenom></span>, votre demande est complète.</h2>
        <p>Nous vous rappelons sous deux jours ouvrés pour convenir d’une visite.</p>
        ${e.exemple ? '<p class="note"><strong>Ceci est un exemple de site.</strong> Rien n’a été envoyé ni enregistré. Sur un site en service, la demande arrive dans la boîte mail de l’entreprise.</p>' : ''}
        <button class="btn" type="button" data-recommencer>Faire une autre demande</button>
      </div>
      </div>
      <aside>
        <h2>Plus simple de vive voix ?</h2>
        <p>${appel(h, 'grand')}</p>
        <p>${e.horaires}.</p>
        <p><a class="courriel" href="mailto:${e.email}" translate="no">${e.email}</a></p>
        <h2>Ce qui se passe ensuite</h2>
        <ol><li>Nous vous rappelons sous deux jours ouvrés.</li><li>Nous venons voir le jardin, environ une heure.</li><li>Vous recevez un devis détaillé, sans engagement.</li></ol>
      </aside>
    </div>
  </section>`;

const pageMentions = () => `
  <section class="tete"><div class="large"><h1>Mentions légales</h1><p>${e.exemple ? 'Page d’exemple : ces informations sont à compléter avec celles de l’entreprise avant la mise en ligne.' : 'Informations sur l’éditeur du site et l’usage de vos données.'}</p></div></section>
  <section class="bande serre sans-haut"><div class="large prose">
    <h2>Éditeur du site</h2>
    <p>${e.nom}, ${e.adresse}. Téléphone : ${e.telephone}. E-mail : ${e.email}.</p>
    <p>Forme juridique, capital, numéro SIRET, numéro de TVA et nom du responsable de publication : à compléter.</p>
    <h2>Assurance professionnelle</h2>
    <p>Nom de l’assureur, zone couverte et numéro de contrat de garantie décennale : à compléter.</p>
    <h2>Hébergement</h2>
    <p>Nom, adresse et téléphone de l’hébergeur : à compléter.</p>
    <h2>Photographies</h2>
    <p>${e.exemple ? 'Les photographies de cet exemple ont été créées par intelligence artificielle. Elles seront remplacées par celles des vrais chantiers.' : 'Les photographies présentent des chantiers réalisés par l’entreprise.'}</p>
    <h2 id="confidentialite">Politique de confidentialité</h2>
    <p>Les informations saisies dans le formulaire servent uniquement à répondre à votre demande et à préparer votre devis. Elles ne sont ni vendues, ni transmises à des tiers.</p>
    <p>Elles sont conservées trois ans après notre dernier échange. Vous pouvez demander à les consulter, à les corriger ou à les supprimer en écrivant à ${e.email}. Si la réponse ne vous convient pas, vous pouvez saisir la CNIL.</p>
    <h2>Cookies</h2>
    <p>Ce site ne dépose aucun cookie et ne mesure pas votre navigation. C’est pour cela qu’il n’affiche pas de bandeau.</p>
  </div></section>`;

const page404 = (h) => `
  <section class="tete perdue"><div class="large"><h1>Cette page n’existe pas.</h1><p>Le lien est peut-être ancien. Repartez de l’accueil ou regardez nos jardins.</p>
  <div class="actions"><a class="btn" href="${h.lien('accueil')}">Retour à l’accueil</a><a class="btn clair" href="${h.lien('realisations')}">Voir les réalisations</a></div></div></section>`;

const pages = [
  { id: 'accueil', menu: null, titre: `${e.nom}, paysagiste à ${e.ville}`, description: `Conception, terrasses, plantations et entretien de jardins pour les particuliers, à ${e.ville} et 30 km autour. Visite et devis gratuits.`, corps: accueil },
  { id: 'prestations', menu: 'prestations', titre: `Prestations | ${e.nom}`, description: 'Conception de jardin, terrasses et allées, plantations, clôtures, haies, murets et entretien à l’année.', corps: pagePrestations },
  { id: 'realisations', menu: 'realisations', titre: `Réalisations | ${e.nom}`, description: 'Sept jardins réalisés : terrain en pente, cour de ville, jardin sec, terrasse en mélèze, entrée en granit.', corps: pageRealisations },
  { id: 'entreprise', menu: 'entreprise', titre: `L’entreprise | ${e.nom}`, description: 'Quatre personnes qui dessinent, construisent et entretiennent vos jardins.', corps: pageEntreprise },
  { id: 'devis', menu: 'devis', titre: `Demander un devis | ${e.nom}`, description: 'Décrivez votre jardin en trois minutes. Visite et devis gratuits.', corps: pageDevis },
  { id: 'mentions-legales', menu: null, titre: `Mentions légales | ${e.nom}`, description: 'Mentions légales et politique de confidentialité.', corps: pageMentions },
  ...realisations.map((r) => ({ id: r.id, menu: 'realisations', titre: `${r.titre} | ${e.nom}`, description: r.resume, corps: (h) => pageChantier(h, r) })),
  { id: '404', statiqueSeulement: true, menu: null, titre: `Page introuvable | ${e.nom}`, description: 'Cette page n’existe pas.', corps: page404 },
];

const liens = [['realisations', 'Réalisations'], ['entreprise', 'L’entreprise']];

const entete = (h) => `
<a class="evitement" href="#contenu">Aller au contenu</a>
${e.exemple ? '<p class="bandeau">Exemple de site. Entreprise et réalisations fictives.</p>' : ''}
<header class="entete">
  <div class="large barre">
    <a class="logo" href="${h.lien('accueil')}" translate="no" aria-label="${e.nom}, accueil">${e.nom}</a>
    <nav class="menu" aria-label="Menu principal">
      <button type="button" class="ouvre-sous-menu" aria-expanded="false" aria-controls="sous-menu" data-menu="prestations">Prestations ${h.icone('caret-down', 'bold')}</button>
      ${liens.map(([id, n]) => `<a href="${h.lien(id)}" data-menu="${id}">${n}</a>`).join('\n      ')}
    </nav>
    <div class="droite">
      ${appel(h)}
      ${devis(h, 'petit')}
      <button type="button" class="burger" aria-haspopup="dialog" aria-controls="menu-mobile">${h.icone('list', 'bold')}<span>Menu</span></button>
    </div>
  </div>
  <div class="sous-menu" id="sous-menu" hidden>
    <div class="large">
      <ul>${prestations.map((p) => `<li><a href="${h.lien('prestations', p.id)}">${h.photo(p.photo, { alt: '', sizes: '230px' })}<span>${p.nom}</span></a></li>`).join('')}</ul>
      <a class="fleche" href="${h.lien('prestations')}">Toutes les prestations ${h.icone('arrow-right')}</a>
    </div>
  </div>
</header>
<dialog class="menu-mobile" id="menu-mobile" aria-label="Menu">
  <div class="barre"><span class="logo" translate="no">${e.nom}</span><button type="button" class="burger" data-fermer>${h.icone('x', 'bold')}<span>Fermer</span></button></div>
  <nav aria-label="Menu mobile">
    <a href="${h.lien('accueil')}">Accueil</a>
    <a href="${h.lien('prestations')}">Prestations</a>
    <ul>${prestations.map((p) => `<li><a href="${h.lien('prestations', p.id)}">${p.nom}</a></li>`).join('')}</ul>
    ${liens.map(([id, n]) => `<a href="${h.lien(id)}">${n}</a>`).join('\n    ')}
  </nav>
  <div class="bas">${devis(h)}${appel(h)}</div>
</dialog>`;

const pied = (h, { devis: surDevis }) => `
<footer class="pied">
  <div class="large">
    <div class="appel-final" data-appel-final${surDevis ? ' hidden' : ''}>
      <h2>Montrez-nous votre jardin.</h2>
      <p>La visite et le devis sont gratuits.</p>
      <div class="actions">${devis(h)}${appel(h, 'grand')}</div>
    </div>
    <div class="colonnes">
      <div><a class="logo" href="${h.lien('accueil')}" translate="no">${e.nom}</a><p>${e.adresse}<br>${e.horaires}</p><p><a href="mailto:${e.email}" translate="no">${e.email}</a></p></div>
      <nav aria-label="Prestations, pied de page"><h3>Prestations</h3><ul>${prestations.map((p) => `<li><a href="${h.lien('prestations', p.id)}">${p.nom}</a></li>`).join('')}</ul></nav>
      <nav aria-label="Pied de page"><h3>Nous connaître</h3><ul>${[...liens, ['devis', 'Demander un devis'], ['mentions-legales', 'Mentions légales']].map(([id, n]) => `<li><a href="${h.lien(id)}">${n}</a></li>`).join('')}</ul></nav>
    </div>
    ${e.exemple ? '<p class="fin">Site d’exemple. L’entreprise, les chantiers et les coordonnées sont fictifs, les photographies sont créées par intelligence artificielle.</p>' : ''}
  </div>
</footer>
<div class="barre-mobile" data-barre-mobile${surDevis ? ' hidden' : ''}><a href="tel:${e.telephoneLien}">${h.icone('phone')}Appeler</a>${devis(h)}</div>`;

module.exports = { pages, entete, pied, entreprise: e };
