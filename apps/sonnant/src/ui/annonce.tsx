import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useSyncExternalStore } from 'react';

interface Annonce {
  id: number;
  texte: string;
  annuler?: () => void;
}

let courante: Annonce | null = null;
let minuterie: ReturnType<typeof setTimeout> | undefined;
let compteur = 0;
const abonnes = new Set<() => void>();

function poser(a: Annonce | null): void {
  courante = a;
  for (const f of abonnes) f();
}

/** Message bref en bas de l'écran, avec un bouton Annuler si on peut revenir en arrière. */
export function annoncer(texte: string, annuler?: () => void): void {
  clearTimeout(minuterie);
  poser({ id: ++compteur, texte, annuler });
  minuterie = setTimeout(() => poser(null), annuler ? 7000 : 4000);
}

export const annoncerErreur = (e: unknown): void => annoncer(e instanceof Error && e.message ? e.message : 'Une erreur est survenue. Réessayez.');

export function Annonces() {
  const a = useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => courante,
  );
  return (
    <div className="annonces" role="status" aria-live="polite">
      <AnimatePresence>
        {a && (
          <m.div key={a.id} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
            <span>{a.texte}</span>
            {a.annuler && (
              <button
                type="button"
                onClick={() => {
                  a.annuler?.();
                  poser(null);
                }}
              >
                Annuler
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
