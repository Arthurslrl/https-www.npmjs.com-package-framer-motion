import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Historique de navigateur réduit au nécessaire, pour suivre les allers et retours. */
function navigateur(ancre = '') {
  const pile: { etat: unknown; hash: string }[] = [{ etat: null, hash: ancre }];
  let ici = 0;
  const lieu = { pathname: '/', search: '', get hash() { return pile[ici].hash; } };
  const ecouteurs: (() => void)[] = [];
  const hash = (url: string) => (url.includes('#') ? url.slice(url.indexOf('#')) : '');
  vi.stubGlobal('location', lieu);
  vi.stubGlobal('window', { scrollY: 0, addEventListener: (_: string, f: () => void) => ecouteurs.push(f) });
  vi.stubGlobal('history', {
    get state() { return pile[ici].etat; },
    pushState: (etat: unknown, _: string, url: string) => { pile.splice(ici + 1); pile.push({ etat, hash: hash(url) }); ici++; },
    replaceState: (etat: unknown, _: string, url: string) => { pile[ici] = { etat, hash: hash(url) }; },
    back: () => { ici--; for (const f of ecouteurs) f(); },
  });
  return lieu;
}

const charger = async () => { vi.resetModules(); return import('../../src/ui/routes'); };

describe('adresses des écrans', () => {
  beforeEach(() => void navigateur());

  it('relit chaque adresse qu’il écrit', async () => {
    const { adresse, lireRoute } = await charger();
    for (const r of [{ nom: 'accueil' }, { nom: 'pro' }, { nom: 'facture', id: 'ab12' }, { nom: 'suites', id: 'x' }, { nom: 'message', id: 'ab12', etape: 'ferme' }] as const) expect(lireRoute(adresse(r))).toEqual(r);
  });

  it('ramène à l’accueil pour une adresse inconnue ou incomplète', async () => {
    const { lireRoute } = await charger();
    for (const a of ['', '#', '#facture', '#message-ab12', '#message-ab12-demeure', '#pro-1', '#constructor', '#activer=abc']) expect(lireRoute(a)).toEqual({ nom: 'accueil' });
  });
});

describe('bouton retour', () => {
  it('revient à l’écran précédent, puis quitte l’app depuis l’accueil', async () => {
    const lieu = navigateur();
    const { aller, retourMateriel } = await charger();
    aller({ nom: 'facture', id: 'a' });
    aller({ nom: 'demeure', id: 'a' });
    expect(lieu.hash).toBe('#demeure-a');
    expect(retourMateriel()).toBe(true);
    expect(lieu.hash).toBe('#facture-a');
    expect(retourMateriel()).toBe(true);
    expect(lieu.hash).toBe('');
    expect(retourMateriel()).toBe(false);
  });

  it('remonte à l’écran parent quand on arrive par une notification', async () => {
    const lieu = navigateur('#demeure-a');
    const { retourMateriel } = await charger();
    retourMateriel();
    expect(lieu.hash).toBe('#facture-a');
    retourMateriel();
    expect(lieu.hash).toBe('');
  });

  it('n’empile pas deux fois le même écran', async () => {
    navigateur();
    const { aller, retourMateriel } = await charger();
    aller({ nom: 'pro' });
    aller({ nom: 'pro' });
    retourMateriel();
    expect(retourMateriel()).toBe(false);
  });
});
