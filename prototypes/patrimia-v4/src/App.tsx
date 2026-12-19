/* Racine : coque, routeur, transitions de page.
   Une page sort en fondu léger, la suivante monte de 10 px. Le focus clavier est
   placé sur le titre de la nouvelle page (sauf au premier chargement) pour que
   les lecteurs d'écran annoncent le changement. */
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { parse, section, useHash } from "./lib/router";
import { EASE } from "./lib/motion";
import { useStore } from "./lib/store";
import { signaux } from "./data/model";
import { BottomNav, MobileHeader, Sidebar } from "./components/layout/Shell";
import { Toast } from "./components/ui/Overlay";
import { MoreSheet } from "./screens/More";
import { AssistantPanel } from "./components/assistant/AssistantPanel";
import { Today } from "./screens/Today";
import { Clients } from "./screens/Clients";
import { ClientSheet } from "./screens/ClientSheet";
import { Compliance } from "./screens/Compliance";
import { Wealth } from "./screens/Wealth";
import { Insights } from "./screens/Insights";
import { NotFound } from "./screens/NotFound";

export function App() {
  const hash = useHash();
  const route = parse(hash);
  const { handled, setMoreOpen } = useStore();
  const initialKey = useRef<string | null>(null);
  const lateDot = signaux.some((s) => s.horizon === "retard" && !handled.has(s.id));

  const key = route.name === "client" ? "client-" + route.id : route.name;
  if (initialKey.current === null) initialKey.current = key;
  // Le panneau « Plus » se referme si l'on change de page (lien, bouton retour).
  useEffect(() => setMoreOpen(false), [key, setMoreOpen]);
  let screen;
  switch (route.name) {
    case "today":
      screen = <Today />;
      break;
    case "clients":
      screen = <Clients />;
      break;
    case "client":
      screen = <ClientSheet id={route.id} />;
      break;
    case "wealth":
      screen = <Wealth />;
      break;
    case "compliance":
      screen = <Compliance />;
      break;
    case "insights":
      screen = <Insights />;
      break;
    default:
      screen = <NotFound />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="ambient" aria-hidden="true" />
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only-focusable fixed top-3 left-3 z-50 rounded-full bg-gold px-4 py-2 text-[13px] font-medium text-on-gold"
      >
        Aller au contenu
      </a>
      <Sidebar active={section(route)} lateDot={lateDot} />
      <div className="relative z-10 lg:pl-[248px]">
        <MobileHeader />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1240px] px-5 pt-9 pb-[calc(120px+env(safe-area-inset-bottom))] outline-none sm:px-8 lg:px-12 lg:pt-16 lg:pb-24">
          <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0 })}>
            <motion.div
              key={key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.22, ease: EASE } }}
              transition={{ duration: 0.55, ease: EASE }}
              onAnimationComplete={(def) => {
                // Seulement à l'entrée d'une page, et jamais au premier chargement.
                if ((def as { opacity?: number }).opacity !== 1 || key === initialKey.current) return;
                initialKey.current = "";
                document.getElementById("page-title")?.focus({ preventScroll: true });
              }}
            >
              {screen}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <BottomNav active={section(route)} lateDot={lateDot} />
      <MoreSheet />
      <AssistantPanel />
      <Toast />
    </MotionConfig>
  );
}
