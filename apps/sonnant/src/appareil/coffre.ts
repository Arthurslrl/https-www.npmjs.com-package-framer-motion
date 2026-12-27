import { Preferences } from '@capacitor/preferences';

/** Clés de stockage. Ne jamais les renommer : les données des utilisateurs sont dessous. */
export const CLES = {
  donnees: 'sonnant.donnees',
  abimees: 'sonnant.donnees.abimees',
  licence: 'sonnant.licence',
  taux: 'sonnant.taux',
} as const;

type Cle = (typeof CLES)[keyof typeof CLES];

export async function lire(cle: Cle): Promise<string | null> {
  try {
    return (await Preferences.get({ key: cle })).value;
  } catch {
    return null;
  }
}

let file: Promise<unknown> = Promise.resolve();

/** Les écritures passent l'une après l'autre : la dernière version gagne toujours. Rend false si l'appareil refuse. */
export function ecrire(cle: Cle, valeur: string): Promise<boolean> {
  const ecriture = file.then(async () => {
    try {
      await Preferences.set({ key: cle, value: valeur });
      return true;
    } catch {
      return false;
    }
  });
  file = ecriture;
  return ecriture;
}

export async function effacer(cle: Cle): Promise<void> {
  try {
    await Preferences.remove({ key: cle });
  } catch {
    /* Rien à effacer si le stockage est indisponible. */
  }
}

/** Demande au navigateur de ne pas purger les données du site. Sans effet dans les applis des stores. */
export function garderDurablement(): void {
  void navigator.storage?.persist?.().catch(() => false);
}
