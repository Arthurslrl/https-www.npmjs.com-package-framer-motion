import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { formaterEuros } from '../domaine/argent';
import { Icone, type NomIcone } from './icones';
import { adresse, aller, retour, type Route } from './routes';

export function Lien({ vers, className, children, ...reste }: { vers: Route; className?: string; children: ReactNode; 'aria-current'?: 'page'; 'aria-label'?: string }) {
  const suivre = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    aller(vers);
  };
  return (
    <a href={adresse(vers)} className={className} onClick={suivre} {...reste}>
      {children}
    </a>
  );
}

export function Entete({ titre, route, menu }: { titre: string; route: Route; menu?: () => void }) {
  return (
    <header className="entete">
      <button type="button" className="bouton-rond" aria-label="Retour" onClick={() => retour(route)}>
        <Icone nom="retour" />
      </button>
      <h1 tabIndex={-1}>{titre}</h1>
      {menu && (
        <button type="button" className="bouton-rond" aria-label="Plus d’actions" onClick={menu}>
          <Icone nom="points" />
        </button>
      )}
    </header>
  );
}

/** Quand la somme change, elle défile jusqu'à sa nouvelle valeur. La vraie valeur est toujours celle lue par les lecteurs d'écran. */
export function Montant({ centimes, className = '' }: { centimes: number; className?: string }) {
  const [affiche, setAffiche] = useState(centimes);
  const depart = useRef(centimes);
  const sobre = useReducedMotion();
  useEffect(() => {
    if (sobre) {
      setAffiche(centimes);
      depart.current = centimes;
      return;
    }
    const anim = animate(depart.current, centimes, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        depart.current = v;
        setAffiche(Math.round(v));
      },
    });
    return () => anim.stop();
  }, [centimes, sobre]);
  return (
    <span className={`montant ${className}`}>
      <span aria-hidden="true">{formaterEuros(affiche)}</span>
      <span className="lu">{formaterEuros(centimes)}</span>
    </span>
  );
}

interface ProprietesChamp {
  nom: string;
  libelle: string;
  valeur: string;
  onChange: (v: string) => void;
  erreur?: string | null;
  aide?: ReactNode;
  type?: 'text' | 'email' | 'tel' | 'date';
  mode?: 'decimal' | 'text';
  exemple?: string;
  suffixe?: string;
  lignes?: number;
  completer?: string;
  max?: string;
  min?: string;
  onBlur?: () => void;
}

export function Champ({ nom, libelle, valeur, onChange, erreur, aide, type = 'text', mode, exemple, suffixe, lignes, completer = 'off', max, min, onBlur }: ProprietesChamp) {
  const id = useId();
  const communs = {
    id,
    name: nom,
    value: valeur,
    placeholder: exemple,
    autoComplete: completer,
    onBlur,
    'aria-invalid': erreur ? true : undefined,
    'aria-describedby': erreur || aide ? `${id}-note` : undefined,
  };
  return (
    <div className={`champ${erreur ? ' champ-erreur' : ''}`}>
      <label htmlFor={id}>{libelle}</label>
      <div className="saisie">
        {type === 'date' && !valeur && (
          <span className="date-vide" aria-hidden="true">
            Choisir
            <Icone nom="agenda" />
          </span>
        )}
        {lignes ? (
          <textarea {...communs} rows={lignes} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input {...communs} type={type} inputMode={mode} max={max} min={min} spellCheck={type === 'text' && !mode ? undefined : false} onChange={(e) => onChange(e.target.value)} />
        )}
        {suffixe && <span aria-hidden="true">{suffixe}</span>}
      </div>
      {(erreur || aide) && (
        <p id={`${id}-note`} className={erreur ? 'note-erreur' : 'note'}>
          {erreur || aide}
        </p>
      )}
    </div>
  );
}

export function Choix<T extends string>({ libelle, valeur, options, onChange }: { libelle: string; valeur: T; options: { id: T; texte: string }[]; onChange: (v: T) => void }) {
  const nom = useId();
  return (
    <fieldset className="choix">
      <legend>{libelle}</legend>
      <div>
        {options.map((o) => (
          <label key={o.id}>
            <input type="radio" name={nom} value={o.id} checked={valeur === o.id} onChange={() => onChange(o.id)} />
            <span>{o.texte}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Interrupteur({ libelle, aide, actif, onChange }: { libelle: string; aide?: string; actif: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="interrupteur">
      <span>
        {libelle}
        {aide && <small>{aide}</small>}
      </span>
      <input type="checkbox" role="switch" checked={actif} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Panneau qui monte du bas de l'écran. Un vrai <dialog> : Échap, focus et lecteurs d'écran marchent d'office. */
export function Feuillet({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="feuillet" aria-labelledby={id} onClose={onFermer} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div>
        <header>
          <h2 id={id}>{titre}</h2>
          <button type="button" className="bouton-rond" aria-label="Fermer" onClick={() => ref.current?.close()}>
            <Icone nom="fermer" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function LigneAction({ icone, texte, note, onClick, danger }: { icone: NomIcone; texte: string; note?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" className={`ligne-action${danger ? ' danger' : ''}`} onClick={onClick}>
      <Icone nom={icone} />
      <span>
        {texte}
        {note && <small>{note}</small>}
      </span>
    </button>
  );
}

/** Brouillon de formulaire : il survit si le téléphone ferme l'app pendant qu'on va relire sa facture. */
export function useBrouillon<T extends object>(cle: string, initial: T): [T, (modif: Partial<T>) => void, () => void] {
  const [valeur, setValeur] = useState<T>(() => {
    try {
      const lu: unknown = JSON.parse(sessionStorage.getItem(cle) ?? 'null');
      return lu && typeof lu === 'object' ? { ...initial, ...lu } : initial;
    } catch {
      return initial;
    }
  });
  const modifier = (modif: Partial<T>) =>
    setValeur((v) => {
      const suivante = { ...v, ...modif };
      memoriser(cle, suivante);
      return suivante;
    });
  return [valeur, modifier, () => oublier(cle)];
}

export function memoriser(cle: string, valeur: object): void {
  try {
    sessionStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    /* Sans stockage de session, le brouillon vit seulement à l'écran. */
  }
}

export function oublier(cle: string): void {
  try {
    sessionStorage.removeItem(cle);
  } catch {
    /* Rien à oublier. */
  }
}
