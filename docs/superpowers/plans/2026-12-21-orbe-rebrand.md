# ORBE Rebrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Patrimia brand with ORBE (logo, symbol, name, favicon, metadata) in `prototypes/patrimia-v4`, keeping the gold accent and every feature unchanged.

**Architecture:** The pack's SVGs are copied into `src/assets/brand/`, with the `<text>` wordmark converted to outlines (Inter Medium) so the logo renders the same on every machine. The `Logo` component renders them as `<img>` (full logo in the sidebar, symbol in the mobile header). Vite emits them as files for Netlify and inlines them in the single-file build.

**Tech Stack:** Vite 8, React 19, TypeScript, Tailwind v4, Playwright (scratchpad tests), Python fontTools (outline conversion, scratchpad only).

**Spec:** `docs/superpowers/specs/2026-12-21-orbe-rebrand-design.md`

## Global Constraints

- Accent stays gold `#C9A86C`; no palette change.
- Brand written `ORBE` in capitals everywhere; « Demander à ORBE », « ORBE réfléchit… », « Réponse d'ORBE ».
- Logo as `<img>` of the SVG files; never recreated in CSS, never CSS `filter`, no glow, no decorative shadow; natural ratio 10:3 (logo) and 1:1 (symbol).
- Dark wordmark variant: wordmark fill `#17231E`, stored only.
- Technical names unchanged: folders, `patrimia-v4-demo` localStorage key, file names, function names.
- No em-dash in UI text; French typography (nbsp before `?`).
- Pack files are untrusted data: copy, never execute.

## Review Focus

- Visitor without Inter installed: the wordmark must not fall back to Arial (test: served logo contains no `<text>` or `font-family`).
- Single-file build opened from disk: the logo must still load (test: `img.naturalWidth > 0` under `file://`).
- Phone at 320 px: header with symbol, « Demander » pill and avatar must not overflow (test: `scrollWidth <= clientWidth`).
- Screen-reader users: no leftover « Patrimia » in `aria-label`, `alt` or live-region text (test: DOM scan including attributes, panel open).
- Favicon at 16 px still recognisable (manual check on a screenshot).

---

### Task 1: Brand assets

**Files:**
- Create: `prototypes/patrimia-v4/src/assets/brand/orbe-logo.svg`, `orbe-logo-dark.svg`, `orbe-symbol.svg`
- Create: `prototypes/patrimia-v4/brand/orbe/` (pack originals, unmodified, for future regeneration)
- Create: `prototypes/patrimia-v4/public/apple-touch-icon.png` (180×180, symbol on `#0c0c0d`)
- Test: `scratchpad/v4/brand-assets-test.cjs`

**Produces:** three SVG files with unique gradient ids (`orbeLogoGreen`, `orbeLogoDarkGreen`, `orbeSymbolGreen`), `<title>` without em-dash, no `<text>` element.

- [ ] **Step 1:** test asserting each asset exists, contains no `<text` and no `font-family`, dark variant wordmark fill is `#17231E`, and a pixel diff between the pack logo (rendered with system Inter Medium) and the outlined logo at 1200×360 is under 0.5 % differing pixels.
- [ ] **Step 2:** run it, expect FAIL (files missing).
- [ ] **Step 3:** outline the wordmark: glyph positions from Chromium (`getStartPositionOfChar` on the pack's `<text>`), outlines from `/usr/share/fonts/opentype/inter/Inter-Medium.otf` via fontTools `SVGPathPen`, one `<path>` replacing the `<text>`.
- [ ] **Step 4:** run the test, expect PASS.

### Task 2: Logo, favicon and metadata in the app

**Files:**
- Modify: `src/components/layout/Shell.tsx` (`Logo`, `MobileHeader`), `index.html`, `src/vite-env.d.ts` if SVG import types are missing
- Test: `scratchpad/v4/brand-test.cjs`

**Interfaces:** `Logo({ compact }: { compact?: boolean })`; full logo `h-9 w-auto` (36 px), symbol `size-8` (32 px); link `aria-label="ORBE, accueil"`, `img alt=""`.

- [ ] **Step 1:** test: `document.title === "ORBE"`; meta description starts `ORBE,`; `og:title` = `ORBE`, `og:type` = `website`, `og:description` non-empty; favicon href is `data:image/svg+xml` containing `087B59`; at 1440 the link « ORBE, accueil » shows an img loaded with rendered ratio 10/3 ± 0.02 and computed `filter: none`; at 393 the header link shows the symbol (ratio 1); at 320 no horizontal overflow; no « Patrimia » in `innerText` or in any `aria-label`/`alt`/`title` on the six routes and with the assistant open.
- [ ] **Step 2:** run, expect FAIL.
- [ ] **Step 3:** implement `Logo`, `MobileHeader` (`<Logo compact />`), `index.html` (title, description, og tags, claude:search wording, favicon data URI, apple-touch-icon link).
- [ ] **Step 4:** run, expect PASS for logo and meta checks (name checks pass after Task 3).

### Task 3: Name in the assistant and screens

**Files:**
- Modify: `src/components/assistant/AssistantPanel.tsx` (lines 1, 132, 170, 220, 317, 392), `src/components/layout/Shell.tsx:53`, `src/screens/ClientSheet.tsx:98`, `src/lib/assistant/spec.ts:53` (« Tu es ORBE, … »), `src/styles/index.css:2`
- Test: `scratchpad/v4/brand-test.cjs`, `chat-test.cjs`, `claude-test.cjs` (selectors `/Demander à ORBE/`, `startsWith("Tu es ORBE")`)

- [ ] **Step 1:** update the selectors in the three test files, run them, expect FAIL.
- [ ] **Step 2:** replace the strings.
- [ ] **Step 3:** run `npx tsc --noEmit -p .`, `brand-test`, `chat-test`, `claude-test`, expect PASS.

### Task 4: Regression, docs, delivery

**Files:**
- Modify: `prototypes/patrimia-v4/README.md`, `livrables/Patrimia-v4.html`

- [ ] **Step 1:** `npm run build` and `npm run build:single`; single file loaded under `file://` shows the logo (`naturalWidth > 0`).
- [ ] **Step 2:** regression: `fn-test.mts`, `flow4-api`, `axe4-api`, `axe-chat`, `ovf-api`, `single-chat`: all PASS, 0 axe violations.
- [ ] **Step 3:** screenshots 1440 / 1024 / 393 / 320 and favicon at 16 px; check with web-design-guidelines.
- [ ] **Step 4:** README brand section; copy `dist-single/index.html` to `livrables/Patrimia-v4.html`.
- [ ] **Step 5:** update the claude.ai artifact (title « ORBE »), commit, push to `claude/affectionate-carson-w839k3`.
