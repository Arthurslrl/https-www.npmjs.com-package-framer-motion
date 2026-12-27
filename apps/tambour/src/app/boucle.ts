import { useEffect, useRef, useState } from 'react';
import { contexteAudio, frapper } from './moteur-ui';

const FRAPPE = [['charley', 72], ['marimba', 74], ['claire', 72], ['grosse', 72]] as const;

export function jouerPad(rangee: number, jour = 1, quandJouer = 0) {
  const [g, h] = FRAPPE[rangee]!;
  frapper(g, g === 'marimba' ? h + [0, 2, 4, 7, 9, 12, 14][jour - 1]! : h, quandJouer, 0.8);
}

/** Boucle de la semaine : un jour par temps, une rangée par instrument. */
export function useBoucle(actifs: Set<string>) {
  const [pas, setPas] = useState<number | null>(null);
  const reglage = useRef(actifs);
  reglage.current = actifs;
  const minuterie = useRef<ReturnType<typeof setInterval>>(undefined);
  const arreter = () => { clearInterval(minuterie.current); minuterie.current = undefined; setPas(null); };
  useEffect(() => arreter, []);
  const lancer = () => {
    contexteAudio();
    let i = 0;
    const battre = () => {
      const jour = (i % 8) + 1;
      setPas(jour);
      for (let r = 0; r < 4; r++) if (reglage.current.has(`${jour}-${r}`)) jouerPad(r, jour);
      i++;
    };
    battre();
    minuterie.current = setInterval(battre, 268);
  };
  return { pas, basculer: () => (minuterie.current ? arreter() : lancer()) };
}
