const TRACES = {
  retour: 'M15 5l-7 7 7 7',
  suite: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  points: 'M5 12h.01M12 12h.01M19 12h.01',
  billets: 'M3 8h18v10H3zM6 5h12M12 15.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4z',
  encaisse: 'M4 13l5 5L20 7',
  reglages: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8 19.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  mail: 'M3 6h18v12H3zM3.5 6.5L12 13l8.5-6.5',
  sms: 'M4 5h16v11H11l-4.5 4V16H4z',
  whatsapp: 'M4 20l1.3-4A8.2 8.2 0 118.2 19zM9 9.2c0 3.2 2.6 5.8 5.8 5.8l1-1.6-2-1-1 .9a5 5 0 01-2.1-2.1l.9-1-1-2z',
  copier: 'M9 9h11v11H9zM15 9V4H4v11h5',
  lettre: 'M6 3h9l4 4v14H6zM14.5 3v4.5H19M9 12h7M9 16h7',
  coche: 'M5 12.5l4.5 4.5L19 7.5',
  agenda: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8',
  crayon: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z',
  corbeille: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13',
  partage: 'M12 15V4M8 7.5L12 3.5l4 4M6 12H5v8.5h14V12h-1',
  importer: 'M12 4v11M8 11.5l4 4 4-4M6 12H5v8.5h14V12h-1',
  cadenas: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  fermer: 'M6 6l12 12M18 6L6 18',
  sortie: 'M9 5H5v14h14v-4M13 5h6v6M19 5l-9 9',
} as const;

export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, taille = 22 }: { nom: NomIcone; taille?: number }) {
  return (
    <svg className="icone" width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={nom === 'points' ? 2.6 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACES[nom]} />
    </svg>
  );
}
