import { ArrowLeft } from "@phosphor-icons/react";
import { href } from "../lib/router";
import { PageHead } from "../components/layout/Shell";
import { Button } from "../components/ui/Button";

export function NotFound() {
  return (
    <div className="flex flex-col gap-10">
      <PageHead eyebrow="Page introuvable" title="Cette page n'existe pas">
        <p>Le lien est peut-être incomplet.</p>
      </PageHead>
      <div>
        <Button href={href.today} variant="quiet" icon={ArrowLeft}>
          Revenir à Aujourd'hui
        </Button>
      </div>
    </div>
  );
}
