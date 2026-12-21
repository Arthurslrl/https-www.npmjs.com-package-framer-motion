/* Filet de sécurité : si un écran échoue, la navigation reste utilisable et on propose
   de recharger, au lieu d'une page noire. */
import { Component, type ReactNode } from "react";
import { ArrowClockwise } from "@phosphor-icons/react";
import { PageHead } from "./layout/Shell";
import { Button } from "./ui/Button";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex flex-col items-start gap-10">
        <PageHead eyebrow="Erreur" title="Cet écran n'a pas pu s'afficher">
          <p>Recharge la page. Le reste de l'application fonctionne toujours.</p>
        </PageHead>
        <Button variant="quiet" icon={ArrowClockwise} onClick={() => window.location.reload()}>
          Recharger la page
        </Button>
      </div>
    );
  }
}
