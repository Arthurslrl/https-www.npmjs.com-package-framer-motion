/* "Plus" : ce qui n'a pas besoin d'un onglet. Opérations en cours, équipe,
   et ce qu'il faut savoir sur la démo. S'ouvre en feuille (bas d'écran sur
   mobile, panneau latéral sur ordinateur). */
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { clientById, clients, conseillers, operations } from "../data/model";
import { eurShort } from "../lib/format";
import { href } from "../lib/router";
import { useStore } from "../lib/store";
import { Sheet } from "../components/ui/Overlay";
import { Avatar, Eyebrow } from "../components/ui/primitives";
import { Button } from "../components/ui/Button";

/* Les mentions légales sont une page du site : ni le fichier unique ni l'artefact ne l'emportent. */
const ON_SITE = location.protocol.startsWith("http") && /\/app\/(index\.html)?$/.test(location.pathname);

const STEPS = ["À préparer", "Proposée", "En signature", "Exécutée"];

export function MoreSheet() {
  const { moreOpen, setMoreOpen, reset } = useStore();
  const ongoing = operations.filter((o) => o.etape < 3).sort((a, b) => b.montant - a.montant);
  const total = ongoing.reduce((a, o) => a + o.montant, 0);
  const close = () => setMoreOpen(false);
  return (
    <Sheet open={moreOpen} onClose={close} title="Plus">
      <section aria-labelledby="ops-t">
        <div className="flex items-baseline justify-between">
          <Eyebrow as="h3" id="ops-t">Opérations en cours</Eyebrow>
          <span className="num text-[13px] text-ink-2">{eurShort(total)}</span>
        </div>
        <ul className="mt-4 flex flex-col gap-1">
          {ongoing.map((o) => {
            const c = clientById(o.clientId);
            return (
              <li key={o.id}>
                <a href={c ? href.client(c.id) : href.today} onClick={close} className="-mx-3 block rounded-2xl px-3 py-3 transition-colors hover:bg-white/[0.04]">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[14.5px] text-ink">{c?.nom}</span>
                    <span className="num shrink-0 text-[14px] text-ink-2">{o.montant ? eurShort(o.montant) : "Sans montant"}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-ink-3">{o.libelle}</p>
                  <div className="mt-2.5 flex items-center gap-2" role="img" aria-label={"Étape : " + STEPS[o.etape]}>
                    <span className="flex flex-1 gap-[3px]">
                      {STEPS.map((_, i) => (
                        <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i <= o.etape ? "var(--color-gold)" : "rgb(255 255 255 / 0.08)" }} />
                      ))}
                    </span>
                    <span className="w-24 text-right text-[11.5px] text-ink-3">{STEPS[o.etape]}</span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="team-t" className="mt-10">
        <Eyebrow as="h3" id="team-t">Équipe</Eyebrow>
        <ul className="mt-4 flex flex-col gap-3">
          {conseillers.map((a) => (
            <li key={a.id} className="flex items-center gap-3">
              <Avatar initials={a.initiales} size={34} />
              <span className="flex-1 text-[14.5px] text-ink">{a.nom}</span>
              <span className="num text-[13px] text-ink-3">{clients.filter((c) => c.conseiller === a.id).length} foyers</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="demo-t" className="mt-10 rounded-3xl p-5 hairline">
        <Eyebrow as="h3" id="demo-t">À propos de cette démo</Eyebrow>
        <ul className="mt-3 flex flex-col gap-2 text-[13.5px] leading-relaxed text-ink-2">
          <li>Cabinet, clients et montants sont fictifs.</li>
          <li>Les courbes sont des historiques simulés, qui aboutissent aux chiffres du jour.</li>
          <li>Les actions sont simulées dans ce navigateur : rien n'est envoyé.</li>
        </ul>
        <Button size="sm" variant="quiet" icon={ArrowCounterClockwise} className="mt-5" onClick={reset}>
          Réinitialiser la démo
        </Button>
      </section>

      {ON_SITE && (
        <a href="../mentions-legales/" className="-mx-3 mt-5 inline-block rounded-2xl px-3 py-3 text-[13.5px] text-ink-3 transition-colors hover:bg-white/[0.04] hover:text-ink">
          Mentions légales et données personnelles
        </a>
      )}
    </Sheet>
  );
}
