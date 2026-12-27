import { formaterEuros } from '../../domaine/argent';
import { bilanEncaisse, retardsParClient } from '../../domaine/bilan';
import type { Etat } from '../../etat/magasin';
import { Montant } from '../base';
import { Billet } from '../Billet';
import { Rosace } from '../Rosace';

export function Encaisse({ etat }: { etat: Etat }) {
  const { factures } = etat.donnees;
  const bilan = bilanEncaisse(factures);
  const reglees = factures.filter((f) => f.soldeeLe).sort((a, b) => (b.soldeeLe as string).localeCompare(a.soldeeLe as string));
  const retards = retardsParClient(factures).filter((r) => r.joursMoyens > 0);
  const pire = retards[0]?.joursMoyens ?? 1;

  return (
    <div className="accueil">
      <section className="caisse caisse-verte">
        <Rosace graine="encaisse" className="caisse-rosace" />
        <h1 tabIndex={-1}>Encaissé</h1>
        <Montant centimes={bilan.total} className="caisse-montant" />
        {bilan.frais > 0 && <p>{`dont ${formaterEuros(bilan.frais)} de frais de retard récupérés`}</p>}
      </section>
      {retards.length > 0 && (
        <section className="groupe">
          <h2>Retard moyen par client</h2>
          <ul className="retards">
            {retards.slice(0, 6).map((r) => (
              <li key={r.nom}>
                <span className="retards-nom">{r.nom}</span>
                <span className="retards-jours">{`${r.joursMoyens} ${r.joursMoyens > 1 ? 'jours' : 'jour'}`}</span>
                <span className="retards-barre" aria-hidden="true">
                  <span style={{ width: `${Math.max(3, (r.joursMoyens / pire) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {reglees.length > 0 ? (
        <section className="groupe">
          <h2>
            Factures réglées <span className="compte">{reglees.length}</span>
          </h2>
          <ul className="billets">
            {reglees.map((f) => (
              <Billet key={f.id} facture={f} etat={etat} />
            ))}
          </ul>
        </section>
      ) : (
        <section className="vide">
          <p>Vos factures réglées arrivent ici, avec les frais de retard que vous avez récupérés et le retard moyen de chaque client.</p>
        </section>
      )}
    </div>
  );
}
