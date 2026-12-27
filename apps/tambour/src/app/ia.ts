import { useEffect, useState } from 'react';

type Ecrivain = (consigne: string) => Promise<unknown>;
let promesse: Promise<Ecrivain | null> | undefined;

/** Dans claude.ai, la page peut demander à Claude d'écrire, avec l'abonnement du visiteur. Ailleurs : `null`. */
export function useClaude(): Ecrivain | null {
  const [e, setE] = useState<Ecrivain | null>(null);
  useEffect(() => {
    promesse ??= window.claude ? window.claude.use('sample').then((s) => (s ? (c: string) => s.json(c) : null)).catch(() => null) : Promise.resolve(null);
    let vif = true;
    void promesse.then((x) => { if (vif && x) setE(() => x); });
    return () => { vif = false; };
  }, []);
  return e;
}
export const raisonIa = (e: unknown) => {
  const code = (e as { code?: string })?.code;
  return new Error(code === 'not_granted' ? 'Tu n’as pas autorisé Claude à écrire ici.' : code === 'rate_limited' ? 'Ta limite Claude est atteinte. Réessaie plus tard.' : 'Claude n’a pas pu répondre. Réessaie.');
};
