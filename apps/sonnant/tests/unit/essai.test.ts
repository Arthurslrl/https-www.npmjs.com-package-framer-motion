import { afterEach, describe, expect, it, vi } from 'vitest';

const boutiqueAvec = async (variables: Record<string, string>) => {
  vi.resetModules();
  for (const [nom, valeur] of Object.entries(variables)) vi.stubEnv(nom, valeur);
  const { boutique } = await import('../../src/pro/boutique');
  return (await boutique()).mode;
};

describe('version d’essai', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('ouvre Pro sans payer tant que la vente n’est pas branchée', async () => {
    expect(await boutiqueAvec({ VITE_PRO_ESSAI: '1', VITE_LICENCE_CLE_PUBLIQUE: '' })).toBe('apercu');
  });

  it('fait payer dès que la clé de licence existe, même si l’essai est resté activé', async () => {
    expect(await boutiqueAvec({ VITE_PRO_ESSAI: '1', VITE_LICENCE_CLE_PUBLIQUE: 'cle' })).toBe('web');
  });

  it('garde la vente fermée sans essai ni clé', async () => {
    expect(await boutiqueAvec({ VITE_PRO_ESSAI: '', VITE_LICENCE_CLE_PUBLIQUE: '' })).toBe('fermee');
  });
});
