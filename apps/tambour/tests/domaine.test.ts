import { describe, expect, it } from 'vitest';
import { hasard } from '../src/moteur/temps';
import * as D from '../src/domaine';
import { contenu, fait, projet } from './donnees';

const date = '2026-12-24T10:00:00.000Z';

describe('lecture des faits', () => {
  it('garde ce qu’un client remarque, jette la plomberie', () => {
    expect(D.lireCommit('chore(deps): bump vite')).toBeNull();
    expect(D.lireCommit('ci: cache npm')).toBeNull();
    expect(D.lireCommit('Merge branch main')).toBeNull();
    expect(D.lireCommit('fix typo')).toBeNull();
    expect(D.lireCommit('v1.4.2')).toBeNull();
    expect(D.lireCommit('feat(liste): partage à deux (#42)\n\nChacun coche depuis son téléphone.\n\nCo-Authored-By: X')).toMatchObject({ texte: 'Partage à deux', detail: 'Chacun coche depuis son téléphone', force: 3, brut: 'feat(liste): partage à deux (#42)' });
    expect(D.lireCommit('fix: la date ne se décale plus')?.force).toBe(1);
  });

  it('reconnaît avis, chiffres et questions tapés à la main', () => {
    const f = D.lireTexte('- « Je ne jette presque plus rien » Maïlys, 5/5\n12 400 produits sauvés en novembre\nPeut-on partager ?\n## Titre', date);
    expect(f.map((x) => x.type)).toEqual(['avis', 'chiffre', 'question']);
    expect(f[0]).toMatchObject({ texte: 'Je ne jette presque plus rien', source: { auteur: 'Maïlys', note: 5 } });
    expect(D.lireChiffre(f[1]!.texte)).toEqual({ valeur: '12 400', legende: 'produits sauvés en novembre' });
  });

  it('découpe une note de version GitHub', () => {
    const f = D.lireVersion({ nom: 'v1.4', corps: '## New\n* feat: scan du ticket by @zoe in https://github.com/x/y/pull/3\n## Bug Fixes\n- Corrige le calcul des dates\n## Contributors\n- @zoe merci', url: 'u', date });
    expect(f.map((x) => [x.texte, x.force])).toEqual([['Scan du ticket', 3], ['Corrige le calcul des dates', 1]]);
  });

  it('ne garde que les avis App Store à partir de 4 étoiles, mot pour mot', () => {
    const entree = (note: string, texte: string) => ({ content: { label: texte }, author: { name: { label: 'Léa' } }, 'im:rating': { label: note }, id: { label: '1' } });
    const f = D.lireAvisApple({ feed: { entry: [entree('5', 'Pratique et simple au quotidien'), entree('2', 'Ne marche pas du tout chez moi')] } });
    expect(f).toHaveLength(1);
    expect(f[0]!.source).toMatchObject({ auteur: 'Léa', note: 5 });
  });

  it('raccourcit un avis sans le réécrire', () => {
    const long = 'Super. J’ai arrêté de jeter mes légumes grâce aux alertes. Par contre le widget manque encore un peu de réglages pour mon usage quotidien à la maison.';
    expect(long).toContain(D.extraitAvis(long, 70));
  });
});

describe('rédacteur', () => {
  it('écrit toutes ses formules, toutes acceptées par le garde-fou', () => {
    const faits = D.lireTexte('feat: scan du ticket\nPartager sa liste à deux\nAjout de la recherche vocale - Dis le nom du produit\n« Je ne jette presque plus rien » Maïlys 5/5\n12 400 produits sauvés', date).map((f, i) => fait({ ...f, id: `f${i}` }));
    faits.push(fait({ id: 'q', type: 'question', texte: 'On peut partager la liste ?', detail: 'Oui. Depuis les réglages.' }));
    for (const langue of ['fr', 'en'] as const) for (const ton of ['tu', 'vous'] as const) {
      const p = projet({ langue, ton });
      for (const f of faits) for (const formule of D.formulesPour(f, faits, p)) {
        const t = D.rediger({ projet: p, fait: f, autres: faits, formule, pourLe: date });
        const v = D.verifier(t, p, faits);
        expect(v.points.filter((x) => x.gravite !== 'conseil'), `${formule} ${f.texte}`).toEqual([]);
        expect(t.diapos.length).toBeGreaterThanOrEqual(3);
        expect(t.diapos[0]!.genre).toBe('accroche');
        expect(t.diapos.at(-1)!.genre).toBe('appel');
        expect(JSON.stringify(t)).not.toMatch(/undefined|\*\*|—|–|que jeter/);
      }
    }
  });

  it('accorde le ton et l’élision', () => {
    const p = projet({ ton: 'vous', angles: [{ sinon: 'attendre son tour', peut: 'réserver sa place' }] });
    const t = D.rediger({ projet: p, fait: fait(), formule: 'arret', pourLe: date });
    expect(t.diapos[0]).toMatchObject({ texte: expect.stringMatching(/d’\*attendre votre tour\*/) });
    expect(D.nommer('Ajout du mode sombre')).toBe('Mode sombre');
    expect(D.nommer('Add support for dark mode')).toBe('Dark mode');
    expect(D.nommer('Ajout d’une alerte')).toBe('Alerte');
    expect(D.estInfinitif('Exporter les factures')).toBe(true);
    expect(D.estInfinitif('Dossier partagé')).toBe(false);
  });

  it('ne propose pas d’avant / après sans angle, ni de réponse sans réponse', () => {
    expect(D.formulesPour(fait(), [], projet({ angles: [] }))).toEqual(['attendu', 'coulisses']);
    expect(D.formulesPour(fait({ type: 'question', detail: undefined }), [])).toEqual([]);
  });

  it('montre le vrai message de commit, jamais un commit inventé', () => {
    const avec = D.rediger({ projet: projet(), fait: fait({ source: { genre: 'github', brut: 'feat: scan du ticket' } }), formule: 'coulisses', pourLe: date });
    expect(avec.diapos[1]).toMatchObject({ genre: 'livraison', commande: 'git commit -m "feat: scan du ticket"' });
    const sans = D.rediger({ projet: projet(), fait: fait({ source: { genre: 'manuel' } }), formule: 'coulisses', pourLe: date });
    expect(sans.diapos.some((d) => d.genre === 'livraison')).toBe(false);
  });
});

describe('garde-fou', () => {
  const p = projet();
  const faits = [fait(), fait({ id: 'a', type: 'avis', texte: 'Je ne jette presque plus rien depuis septembre', source: { genre: 'appstore', auteur: 'Maïlys', note: 4 } }), fait({ id: 'n', type: 'chiffre', texte: '12 400 produits sauvés' })];
  const voir = (texte: string, plus: object = {}) => D.verifier({ diapos: [{ genre: 'point', texte }], legende: '', faits: ['f1'], ...plus }, p, faits);
  const genres = (texte: string) => voir(texte).points.map((x) => `${x.genre}:${x.gravite}`);

  it('bloque un chiffre sans source et accepte celui qui en a une', () => {
    expect(genres('Déjà 50 000 téléchargements')).toEqual(['chiffre:bloque']);
    expect(genres('38 % de gaspillage en moins')).toEqual(['chiffre:bloque']);
    expect(voir('12 400 produits sauvés').prouve).toEqual([{ extrait: '12 400', faitId: 'n' }]);
    expect(voir('12400 produits sauvés').etat).toBe('vert');
  });

  it('laisse passer heures, années et petits comptes', () => {
    expect(genres('Il est 19 h, ton frigo est plein')).toEqual([]);
    expect(genres('Rendez-vous à 18h30 en 2027')).toEqual([]);
    expect(genres('En 3 étapes')).toEqual([]);
    expect(genres('3x plus vite')).toEqual(['chiffre:bloque']);
  });

  it('bloque un avis inventé, retouché dans sa note ou mal signé', () => {
    const avis = (texte: string, auteur: string, note?: number) => D.verifier({ diapos: [{ genre: 'avis', texte, auteur, ...(note ? { note } : {}) }], legende: '', faits: ['a'] }, p, faits);
    expect(avis('Application géniale, je recommande', 'Paul', 5).etat).toBe('rouge');
    expect(avis('Je ne jette presque plus rien', 'Maïlys, App Store', 4).etat).toBe('vert');
    expect(avis('Je ne jette presque plus rien', 'Maïlys', 5).etat).toBe('rouge');
    expect(avis('Je ne jette presque plus rien', 'Paul', 4).etat).toBe('orange');
  });

  it('signale superlatifs, fausse urgence, comparaisons et foules imaginaires', () => {
    expect(genres('La meilleure app de cuisine')).toEqual(['superlatif:alerte']);
    expect(genres('Dernière chance pour en profiter')).toEqual(['urgence:alerte']);
    expect(voir('Plus que 48 h').points.map((x) => x.genre)).toContain('urgence');
    expect(genres('Bien mieux que Frigo Magic')).toEqual(['comparaison:alerte']);
    expect(genres('Tout le monde en parle')).toEqual(['source:alerte']);
    expect(genres('Mieux que Bocal d’hier')).toEqual([]);
  });

  it('repère mots interdits, absence de fait et quasi-doublons', () => {
    expect(D.verifier({ diapos: [{ genre: 'point', texte: 'Zéro déchet garanti' }], legende: '', faits: ['f1'] }, projet({ interdits: ['zéro déchet'] }), faits).etat).toBe('rouge');
    expect(D.verifier({ diapos: [{ genre: 'point', texte: 'Bonjour' }], legende: '', faits: [] }, p, faits).points[0]!.genre).toBe('source');
    const c = contenu();
    expect(D.verifier({ ...c, id: 'autre' }, p, faits, [c]).points.map((x) => x.genre)).toContain('doublon');
    expect(D.verifier(c, p, faits, [c]).points.map((x) => x.genre)).not.toContain('doublon');
  });

  it('ne part que si rien ne bloque et que chaque alerte est assumée', () => {
    const verif = voir('La meilleure app de cuisine');
    expect(D.publiable({ verif, assumes: [] })).toBe(false);
    expect(D.publiable({ verif, assumes: [verif.points[0]!.id] })).toBe(true);
    const rouge = voir('Déjà 50 000 téléchargements');
    expect(D.publiable({ verif: rouge, assumes: rouge.points.map((x) => x.id) })).toBe(false);
  });
});

describe('cadence', () => {
  it('garde l’heure murale à travers le changement d’heure', () => {
    const c = { heures: ['08:00', '12:00', '18:00', '21:00'] as [string, string, string, string], pads: ['6-0', '7-0', '1-0'] };
    const l = D.creneaux(c, 'Europe/Paris', new Date('2027-03-26T12:00:00Z'), 5).map((x) => x.date.toISOString());
    expect(l).toEqual(['2027-03-27T07:00:00.000Z', '2027-03-28T06:00:00.000Z', '2027-03-29T06:00:00.000Z']);
    expect(D.debutSemaine(new Date('2027-03-28T20:00:00Z'), 'Europe/Paris').toISOString()).toBe('2027-03-21T23:00:00.000Z');
  });

  it('range une date dans la bonne case, dans le bon fuseau', () => {
    expect(D.caseDe(new Date('2026-12-28T17:20:00Z'), D.CADENCE_DEPART, 'Europe/Paris')).toBe('1-2');
    expect(D.caseDe(new Date('2026-12-28T02:00:00Z'), D.CADENCE_DEPART, 'America/New_York')).toBe('7-3');
  });
});

describe('pilote et résultats', () => {
  const jour = (n: number) => new Date(Date.parse(date) - n * 86_400_000).toISOString();
  const publies = Array.from({ length: 24 }, (_, i) => contenu({ id: `k${i}`, statut: 'publie', formule: i % 2 ? 'avant_apres' : 'attendu', style: i % 3 ? 'affiche' : 'blocs', publieLe: jour(i) }));
  const compteurs = publies.map((c, i) => ({ id: c.id, projetId: 'p1', contenuId: c.id, jour: jour(i).slice(0, 10), visites: c.formule === 'avant_apres' ? 80 + i : 10 + i, bio: 0, inscriptions: c.formule === 'avant_apres' ? 4 : 0, ventes: i === 1 ? 1 : 0, montant: i === 1 ? 1900 : 0 }));

  it('apprend la formule qui marche, sans cesser d’explorer', () => {
    const m = D.mesurer(publies, compteurs);
    const b = D.bras(m, 'formule', ['avant_apres', 'attendu', 'et_si']);
    const alea = hasard('test');
    const tirages = Array.from({ length: 600 }, () => D.choisir(b, alea));
    const part = (x: string) => tirages.filter((t) => t === x).length / 600;
    expect(part('avant_apres')).toBeGreaterThan(0.6);
    expect(part('et_si')).toBeGreaterThan(0.05);
    expect(part('attendu')).toBeLessThan(0.1);
  });

  it('dit ce qu’il sait, et seulement ça', () => {
    const plein = D.bilan(publies, compteurs, new Date(date));
    expect(plein.total).toMatchObject({ ventes: 1, montant: 1900 });
    expect(D.conclure(plein)).toMatch(/« Avant, après » est ta meilleure formule/);
    const vide = D.bilan(publies.slice(0, 3), compteurs, new Date(date));
    expect(vide.lecons).toEqual([]);
    expect(D.conclure(vide)).toMatch(/3 contenus mesurés sur les 8/);
  });

  it('choisit un fait frais, une formule jamais servie pour lui', () => {
    const faits = [fait({ id: 'vieux', date: '2026-08-01T10:00:00.000Z' }), fait({ id: 'frais', date })];
    const c = D.prochain({ projet: projet(), faits, contenus: [], mesures: [], maintenant: new Date(date), alea: hasard('a') })!;
    expect(c.fait.id).toBe('frais');
    const servis = D.formulesPour(faits[1]!, faits, projet()).map((formule) => contenu({ formule, faits: ['frais'] }));
    expect(D.prochain({ projet: projet(), faits, contenus: servis, mesures: [], maintenant: new Date(date), alea: hasard('a') })!.fait.id).toBe('vieux');
    expect(D.prochain({ projet: projet(), faits: [], contenus: [], mesures: [], maintenant: new Date(date), alea: hasard('a') })).toBeNull();
  });
});

describe('échanges avec l’IA et diffusion', () => {
  it('relit la réponse d’une IA, même entourée de texte', () => {
    const json = JSON.stringify({ formule: 'tuto', format: 'video', diapos: [{ genre: 'accroche', texte: 'a' }, { genre: 'point', texte: 'b' }, { genre: 'appel', texte: 'c' }], legende: 'x', faits: ['f1'] });
    expect(D.lireReponse(`Voici :\n\`\`\`json\n${json}\n\`\`\`\nBonne journée`)).toMatchObject({ brouillon: { formule: 'tuto' } });
    expect(D.lireReponse('désolé')).toHaveProperty('erreur');
    expect(D.lireReponse('{"formule":"tuto"')).toHaveProperty('erreur');
    expect(D.consigne({ projet: projet(), faits: [fait()], formule: 'tuto', format: 'video' })).toContain('[f1]');
  });

  it('respecte la longueur et les usages de chaque réseau', () => {
    const c = contenu({ legende: `${'mot '.repeat(200)}\n\n#cuisine #antigaspi`, origine: 'ia' });
    for (const r of Object.keys(D.RESEAUX) as D.ReseauId[]) {
      const l = D.legendePour(r, c, 'https://t.fr/l/abc', true);
      expect(l.length, r).toBeLessThanOrEqual(D.RESEAUX[r].legendeMax);
      expect(l.includes('https://t.fr/l/abc')).toBe(D.RESEAUX[r].lienCliquable);
      expect(l).toContain('#cuisine');
      expect(l).toContain('écrit avec une IA');
    }
    expect(D.refus('youtube', 'carrousel')).toMatch(/vidéo/);
    expect(D.refus('instagram', 'carrousel')).toBeNull();
  });

  it('reconnaît une formule et une vidéo qui sort du lot', () => {
    expect(D.reconnaitre('POV : tu ouvres ton frigo')).toBe('pov');
    expect(D.reconnaitre('Arrête de jeter ton argent')).toBe('arret');
    expect(D.reconnaitre('Comment vider son frigo')).toBe('tuto');
    expect(D.reseauDuLien('https://www.tiktok.com/@bocal/video/1')).toBe('tiktok');
    expect(D.reseauDuLien('https://exemple.fr')).toBeNull();
    expect(D.sortDuLot({ vues: 90_000, habitude: 10_000 })).toBe(true);
    expect(D.sortDuLot({ vues: 90_000 })).toBe(false);
    expect(D.tropProche('Tu jettes combien de yaourts chaque mois', 'Combien de yaourts tu jettes chaque mois ?')).toBe(true);
  });
});
