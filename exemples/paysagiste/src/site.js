// Comportements du site. Tout fonctionne sans bibliothèque ; sans script, les pages restent lisibles.
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const corps = document.body;
  const vues = $$('[data-vue]');

  /* Sous-menu « Prestations » */
  const ouvreur = $('.ouvre-sous-menu');
  const sousMenu = $('#sous-menu');
  const sousMenuOuvert = (oui) => { ouvreur.setAttribute('aria-expanded', oui); sousMenu.hidden = !oui; };
  ouvreur.addEventListener('click', () => sousMenuOuvert(sousMenu.hidden));
  document.addEventListener('click', (ev) => { if (!ev.target.closest('.entete') || ev.target.closest('.entete a')) sousMenuOuvert(false); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !sousMenu.hidden) { sousMenuOuvert(false); ouvreur.focus(); } });
  $('.entete').addEventListener('focusout', (ev) => { if (ev.relatedTarget && !ev.relatedTarget.closest('.entete')) sousMenuOuvert(false); });

  /* Menu mobile */
  const menu = $('#menu-mobile');
  $('.entete .burger').addEventListener('click', () => menu.showModal());
  menu.addEventListener('click', (ev) => { if (ev.target.closest('a, [data-fermer]')) menu.close(); });
  matchMedia('(min-width:1061px)').addEventListener('change', (m) => { if (m.matches && menu.open) menu.close(); });

  /* Barre « Appeler / Demander un devis » : elle arrive quand le haut de la page est passé */
  const barre = $('[data-barre-mobile]');
  const guet = new IntersectionObserver(([x]) => barre.classList.toggle('visible', !x.isIntersecting));
  const surveiller = (zone) => { guet.disconnect(); barre.classList.remove('visible'); const haut = $('.ouverture, .tete', zone); if (haut) guet.observe(haut); };

  /* Aperçu en une page : chaque vue a son #nom, et une ancre ouvre la vue qui la contient */
  if (vues.length) {
    const afficher = (premier) => {
      const cible = document.getElementById(location.hash.slice(1));
      const vue = cible?.closest('[data-vue]');
      if (!vue && !premier) return;
      const active = vue || vues[0];
      const change = active.hidden;
      for (const v of vues) v.hidden = v !== active;
      document.title = active.dataset.titre;
      corps.dataset.actif = active.dataset.actif || '';
      const surDevis = active.dataset.vue === 'devis';
      $('[data-appel-final]').hidden = surDevis;
      barre.hidden = surDevis;
      for (const a of $$('a[href^="#"]')) a.getAttribute('href') === '#' + active.dataset.vue ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
      surveiller(active);
      if (!premier && change) { const titre = $('h1', active); titre.tabIndex = -1; titre.focus({ preventScroll: true }); }
      if (cible && cible !== active) cible.scrollIntoView({ behavior: change ? 'instant' : 'auto' });
      else if (!premier) scrollTo({ top: 0, behavior: 'instant' });
    };
    addEventListener('hashchange', () => afficher(false));
    document.addEventListener('click', (ev) => { const a = ev.target.closest('a[href^="#"]'); if (a && a.hash === location.hash && a.hash !== '#contenu') afficher(false); });
    afficher(true);
  } else surveiller(document);

  /* Comparateur avant / après */
  for (const bloc of $$('[data-comparateur]')) {
    const curseur = $('input', bloc);
    const regler = () => { bloc.style.setProperty('--x', curseur.value); curseur.setAttribute('aria-valuetext', `${curseur.value} % de la photo avant`); };
    curseur.addEventListener('input', regler);
    regler();
  }

  /* Index des prestations : la photo suit la ligne survolée ou sélectionnée au clavier */
  for (const index of $$('[data-index]')) {
    const activer = (ev) => { const li = ev.target.closest('li'); if (li) $$('li', index).forEach((x) => x.classList.toggle('actif', x === li)); };
    index.addEventListener('pointerover', activer);
    index.addEventListener('focusin', activer);
  }

  /* Calendrier du jardin, ouvert sur le mois en cours */
  for (const cal of $$('[data-calendrier]')) {
    const onglets = $$('[role=tab]', cal);
    const choisir = (i, focus) => {
      onglets.forEach((o, n) => { o.setAttribute('aria-selected', n === i); o.tabIndex = n === i ? 0 : -1; $('#mois-' + n).hidden = n !== i; });
      if (focus) onglets[i].focus();
    };
    onglets.forEach((o, i) => {
      o.addEventListener('click', () => choisir(i));
      o.addEventListener('keydown', (ev) => {
        const n = { ArrowRight: i + 1, ArrowLeft: i + 11, Home: 0, End: 11 }[ev.key];
        if (n !== undefined) { ev.preventDefault(); choisir(n % 12, true); }
      });
    });
    choisir(new Date().getMonth());
  }

  /* Filtres des réalisations */
  const filtres = $('[data-filtres]');
  if (filtres) {
    const cartes = $$('[data-galerie] .chantier');
    const filtrer = (type) => {
      const montrees = cartes.filter((c) => { c.hidden = !!type && !c.dataset.types.split(' ').includes(type); return !c.hidden; });
      cartes.forEach((c) => c.classList.toggle('pleine', c === montrees[0] && montrees.length % 2 === 1));
      $$('button', filtres).forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === type));
      $('[data-compte]').textContent = `${montrees.length} réalisation${montrees.length > 1 ? 's' : ''}`;
    };
    filtres.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      filtrer(b.dataset.type);
      if (!vues.length) history.replaceState(null, '', b.dataset.type ? `?type=${b.dataset.type}` : location.pathname);
    });
    const demande = vues.length ? '' : new URLSearchParams(location.search).get('type') || '';
    filtrer($$('button', filtres).some((b) => b.dataset.type === demande) ? demande : '');
  }

  /* Formulaire de devis. Démonstration : rien n'est envoyé. */
  const form = $('[data-formulaire]');
  if (form) {
    const merci = $('#merci');
    const val = (id) => form.elements[id].value.trim();
    const regles = {
      travaux: () => $$('[name=travaux]:checked', form).length ? '' : 'Choisissez au moins une prestation.',
      surface: () => val('surface') ? '' : 'Choisissez une surface, même approximative.',
      delai: () => val('delai') ? '' : 'Choisissez une période.',
      message: () => val('message').length >= 15 ? '' : 'Décrivez votre projet en une phrase au moins.',
      photos: () => {
        const f = [...form.elements.photos.files];
        if (f.length > 6) return 'Choisissez 6 photos au maximum.';
        return f.every((x) => x.type.startsWith('image/')) ? '' : 'Choisissez uniquement des images.';
      },
      nom: () => val('nom') ? '' : 'Indiquez votre nom.',
      codepostal: () => /^\d{5}$/.test(val('codepostal')) ? '' : 'Indiquez un code postal à 5 chiffres.',
      telephone: () => /^(?:\+33|0033|0)[1-9]\d{8}$/.test(val('telephone').replace(/[\s.()-]/g, '')) ? '' : 'Indiquez un numéro français, par exemple 06 12 34 56 78.',
      email: () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('email')) ? '' : 'Indiquez une adresse e-mail complète, par exemple nom@domaine.fr.',
      accord: () => form.elements.accord.checked ? '' : 'Cochez cette case pour que nous puissions vous répondre.',
    };
    const champs = (nom) => nom === 'travaux' ? $$('[name=travaux]', form) : [form.elements[nom]];
    const verifier = (nom) => {
      const texte = regles[nom]();
      const p = $(`#${nom}-erreur`);
      p.hidden = !texte;
      $('span', p).textContent = texte;
      p.closest('.champ').classList.toggle('faux', !!texte);
      champs(nom).forEach((c) => texte ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid'));
      return !texte;
    };
    let tente = false;
    const urls = [];
    const apercus = $('[data-apercus]');
    const montrerPhotos = () => {
      urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
      apercus.replaceChildren(...[...form.elements.photos.files].filter((f) => f.type.startsWith('image/')).slice(0, 6).map((f) => {
        const li = document.createElement('li');
        const img = new Image(88, 88);
        urls.push(img.src = URL.createObjectURL(f));
        img.alt = f.name;
        li.append(img);
        return li;
      }));
    };
    form.addEventListener('input', (ev) => { const n = ev.target.name; if (tente && regles[n]) verifier(n); });
    form.addEventListener('change', (ev) => {
      const n = ev.target.name;
      if (n === 'photos') { montrerPhotos(); verifier('photos'); }
      else if (regles[n] && ev.target.value && ev.target.type !== 'checkbox') verifier(n);
    });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      tente = true;
      const faux = Object.keys(regles).filter((n) => !verifier(n));
      if (faux.length) { champs(faux[0])[0].focus(); return; }
      $('[data-prenom]').textContent = val('nom').split(/\s+/)[0];
      form.hidden = true;
      merci.hidden = false;
      merci.focus({ preventScroll: true });
      merci.scrollIntoView({ block: 'center' });
      form.reset();
      montrerPhotos();
      tente = false;
    });
    $('[data-recommencer]').addEventListener('click', () => { merci.hidden = true; form.hidden = false; $('#travaux-conception').focus(); });
  }
}
