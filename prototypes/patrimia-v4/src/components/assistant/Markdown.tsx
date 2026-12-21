/* Affichage des réponses de l'assistant.
   Un sous-ensemble de Markdown (paragraphes, listes, gras, italique, liens,
   brouillons entre ```), rendu en éléments React : le texte du modèle n'est
   jamais injecté comme HTML. Seuls les liens vers les pages de l'application
   (#client-c16, #conformite…) deviennent cliquables. */
import { Fragment, type ReactNode } from "react";

const INTERNAL = /^#(client-[a-z]\d{1,4}|clients|aujourdhui|patrimoine|conformite|insights)$/;

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "h"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[]; start: number }
  | { kind: "quote"; lines: string[] }
  | { kind: "draft"; text: string };

const UL = /^\s*[-*•]\s+(.*)$/;
const OL = /^\s*(\d{1,2})[.)]\s+(.*)$/;
const H = /^\s*#{1,4}\s+(.*)$/;
const Q = /^\s*>\s?(.*)$/;

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^\s*```/.test(line)) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
      i++;
      out.push({ kind: "draft", text: body.join("\n").replace(/^\n+|\n+$/g, "") });
      continue;
    }
    let m = line.match(H);
    if (m) {
      out.push({ kind: "h", text: m[1].replace(/\*\*/g, "") });
      i++;
      continue;
    }
    if (UL.test(line)) {
      const items: string[] = [];
      while (i < lines.length && (UL.test(lines[i]) || (items.length && /^\s{2,}\S/.test(lines[i]) && !OL.test(lines[i])))) {
        const u = lines[i].match(UL);
        if (u) items.push(u[1]);
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      out.push({ kind: "ul", items });
      continue;
    }
    m = line.match(OL);
    if (m) {
      const start = Number(m[1]) || 1;
      const items: string[] = [];
      while (i < lines.length && (OL.test(lines[i]) || (items.length && /^\s{2,}\S/.test(lines[i]) && !UL.test(lines[i])))) {
        const o = lines[i].match(OL);
        if (o) items.push(o[2]);
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      out.push({ kind: "ol", items, start });
      continue;
    }
    if (Q.test(line)) {
      const body: string[] = [];
      while (i < lines.length && Q.test(lines[i])) body.push(lines[i++].match(Q)![1]);
      out.push({ kind: "quote", lines: body });
      continue;
    }
    const body: string[] = [];
    while (i < lines.length && lines[i].trim() && !UL.test(lines[i]) && !OL.test(lines[i]) && !H.test(lines[i]) && !Q.test(lines[i]) && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
    out.push({ kind: "p", lines: body });
  }
  return out;
}

/* ---------- En ligne : **gras**, *italique*, `code`, [texte](#lien) ---------- */

const TOKEN = /(\*\*([^*]+)\*\*|__([^_]+)__|\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*([^*\n]+)\*(?!\w)|_([^_\n]+)_(?![\w_]))/g;

function inline(text: string, onLink?: () => void, key = ""): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  const re = new RegExp(TOKEN);
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const at = m.index;
    // « 3*4*5 » ou « nom_du_champ » n'est pas de l'italique. Le contrôle se fait ici, et non par une
    // assertion arrière dans l'expression : Safari ne la comprend que depuis la version 16.4, et une
    // seule suffit à empêcher tout le fichier de se charger sur un iPad plus ancien.
    const before = text.charAt(at - 1);
    if ((m[7] && /[\w*]/.test(before)) || (m[8] && /\w/.test(before))) {
      re.lastIndex = at + 1;
      continue;
    }
    if (at > last) out.push(text.slice(last, at));
    const k = key + "-" + n++;
    if (m[2] || m[3]) out.push(<strong key={k} className="font-medium text-ink">{inline(m[2] ?? m[3], onLink, k)}</strong>);
    else if (m[4]) {
      const href = m[5];
      if (INTERNAL.test(href))
        out.push(
          <a key={k} href={href} onClick={onLink} className="text-gold underline decoration-gold/35 underline-offset-[3px] transition-colors hover:decoration-gold">
            {m[4]}
          </a>,
        );
      else out.push(<Fragment key={k}>{m[4]}</Fragment>);
    } else if (m[6]) out.push(<span key={k} className="rounded-md bg-white/[0.06] px-1 py-px text-[0.94em]">{m[6]}</span>);
    else if (m[7] || m[8]) out.push(<em key={k}>{m[7] ?? m[8]}</em>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Le modèle écrit souvent une espace simple devant « : ; ? ! % » : elle devient insécable, pour que
    la ponctuation ne tombe jamais seule en début de ligne. */
const nbsp = (s: string) => s.replace(/([\p{L}\d)»"*'’]) (?=[:;?!»%€](?:[\s*]|$))/gu, "$1\u00a0").replace(/« /g, "«\u00a0");

export function Markdown({ text, onLink }: { text: string; onLink?: () => void }) {
  const blocks = parseBlocks(nbsp(text));
  return (
    <div className="flex flex-col gap-3 text-[14.5px] leading-[1.65] text-ink [overflow-wrap:anywhere]">
      {blocks.map((b, i) => {
        const k = "b" + i;
        switch (b.kind) {
          case "h":
            return (
              <p key={k} className="pt-1 text-[14.5px] font-medium text-ink">
                {inline(b.text, onLink, k)}
              </p>
            );
          case "ul":
            return (
              <ul key={k} className="flex flex-col gap-1.5">
                {b.items.map((it, j) => (
                  <li key={j} className="relative pl-4">
                    <span aria-hidden="true" className="absolute top-[0.72em] left-0.5 size-1 rounded-full bg-gold/70" />
                    {inline(it, onLink, k + j)}
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={k} start={b.start} className="flex list-decimal flex-col gap-1.5 pl-5 marker:text-ink-3">
                {b.items.map((it, j) => (
                  <li key={j} className="pl-1">
                    {inline(it, onLink, k + j)}
                  </li>
                ))}
              </ol>
            );
          case "quote":
            return (
              <blockquote key={k} className="border-l-2 border-gold/40 pl-3.5 text-ink-2">
                {b.lines.map((l, j) => (
                  <Fragment key={j}>
                    {j > 0 && <br />}
                    {inline(l, onLink, k + j)}
                  </Fragment>
                ))}
              </blockquote>
            );
          case "draft":
            return (
              <div key={k} className="rounded-2xl bg-white/[0.03] px-4 py-3.5 text-[14px] whitespace-pre-wrap text-ink-2 hairline">
                {b.text}
              </div>
            );
          default:
            return (
              <p key={k}>
                {b.lines.map((l, j) => (
                  <Fragment key={j}>
                    {j > 0 && <br />}
                    {inline(l, onLink, k + j)}
                  </Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}

/** Texte brut à copier : liens réduits à leur libellé, marques de mise en forme retirées. */
export function plainText(src: string): string {
  return src
    .replace(/```[^\n]*\n?/g, "")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => a ?? b)
    .replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*#{1,4}\s+/gm, "")
    .replace(/^\s*[*•]\s+/gm, "- ")
    .trim();
}
