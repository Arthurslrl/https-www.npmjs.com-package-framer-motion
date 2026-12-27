import { useState } from 'react';
import { DANS_SAFARI } from '../appareil/iphone';
import type { Etat } from '../etat/magasin';
import { Feuillet } from './base';
import { Icone } from './icones';
import { exporterSauvegarde } from './sauvegarde';

/** Sur iPhone et iPad, invite à installer l'app, et à y emporter ses factures : elle démarre vide. */
export function Installer({ etat }: { etat: Etat }) {
  const [ouvert, setOuvert] = useState(false);
  if (!DANS_SAFARI) return null;
  const rempli = etat.donnees.factures.length > 0;
  return (
    <section className="encart installer" aria-label="Installer Sonnant">
      <p>{rempli ? 'Safari peut effacer vos factures si vous passez 7 jours sans ouvrir Sonnant. L’app installée les garde.' : 'Installez Sonnant avant d’ajouter vos factures : Safari ne les garde pas longtemps.'}</p>
      <button type="button" className="bouton bouton-second" onClick={() => setOuvert(true)}>
        Installer Sonnant
      </button>
      {ouvert && (
        <Feuillet titre="Installer Sonnant" onFermer={() => setOuvert(false)}>
          <ol className="marche">
            {rempli && (
              <li>
                <p>Enregistrez vos factures dans Fichiers.</p>
                <button type="button" className="bouton bouton-second" onClick={() => void exporterSauvegarde(etat)}>
                  Exporter mes factures
                </button>
              </li>
            )}
            <li>
              <p>
                Dans Safari, touchez <Icone nom="partage" taille={20} /> Partager, puis «&nbsp;Sur l’écran d’accueil&nbsp;».
              </p>
              <p className="note">Partager est parfois rangé dans le menu «&nbsp;…&nbsp;».</p>
            </li>
            <li>
              <p>{rempli ? 'Ouvrez Sonnant depuis sa nouvelle icône, puis Réglages et «\u00a0Importer une sauvegarde\u00a0».' : 'Ouvrez Sonnant depuis sa nouvelle icône.'}</p>
            </li>
            {etat.pro && (
              <li>
                <p>Dans Réglages, Sonnant Pro, collez votre lien d’activation.</p>
              </li>
            )}
          </ol>
        </Feuillet>
      )}
    </section>
  );
}
