import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionMeasureInput } from 'claude-code'

import type { Gauges, Sample } from '../types'

const gauges = atom({ plugin: 'master-bar', key: 'gauges' } as const, {} as Gauges)
const now = atom({ plugin: 'master-bar', key: 'now' } as const, 0)
const isBusy = atom({ plugin: 'master-bar', key: 'isBusy' } as const, false)
const isCompacting = atom({ plugin: 'master-bar', key: 'isCompacting' } as const, false)
const fiveStart = atom({ plugin: 'master-bar', key: 'fiveStart' } as const, null as Sample | null)

/** Above this many tokens re-read without cache, a send waits for a choice. */
export const GUARD_TOKENS = 100_000
/** The Compact button shows from this context fill. */
export const COMPACT_FROM = 70

const MODEL = 'opus'

const SYSTEM = `You rewrite a draft prompt for Claude Code into a stronger, more ambitious prompt.
Keep the author's intent, facts, names, paths and constraints exactly. Write in the draft's language.
Make it specific: the goal, the context the draft implies, what done looks like, how to check it,
and the next level of ambition the author would want but did not ask for. No filler, no headings
unless the task has several parts. Reply with the rewritten prompt only, nothing before or after.`

type Measure = Pick<SessionMeasureInput, 'context' | 'rateLimits' | 'promptCache'>

export function toGauges(u: Measure): Gauges {
  const limit = (kind: string) => u.rateLimits.find(r => r.kind === kind)?.percentUsed

  return {
    context: u.context.percent,
    fiveHour: limit('five_hour'),
    sevenDay: limit('seven_day'),
    fiveHourResetsAt: u.rateLimits.find(r => r.kind === 'five_hour')?.resetsAt,
    cacheExpiresAt: u.promptCache?.isWarm ? u.promptCache.expiresAt : undefined,
    recacheTokens: u.promptCache?.recacheTokens,
  }
}

export function duration(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

/** The new window start: kept while the window is the same, reset when it moves or the figure drops. */
export function nextStart(start: Sample | null, pct: number | undefined, resetsAt: string | undefined, t: number): Sample | null {
  if (pct === undefined) return start
  if (!start || start.resetsAt !== resetsAt || pct < start.pct) return { t, pct, resetsAt }
  return start
}

/** When the 5-hour limit is reached at the current pace, if before its reset; undefined otherwise. */
export function projection(start: Sample | null, pct: number | undefined, resetsAt: string | undefined, t: number): string | undefined {
  if (!start || pct === undefined || pct >= 100) return undefined
  const elapsed = t - start.t
  const used = pct - start.pct
  if (elapsed < 10 * 60_000 || used <= 0) return undefined
  const toFull = ((100 - pct) / used) * elapsed
  const reset = resetsAt ? Date.parse(resetsAt) - t : NaN
  if (Number.isFinite(reset) && toFull >= reset) return undefined
  return `bloqué dans ~${duration(toFull)}`
}

export function kTokens(n: number): string {
  return `${Math.round(n / 1000)} k`
}

export function ring(percent: number | undefined): string {
  if (percent === undefined) return '○'
  if (percent < 12.5) return '○'
  if (percent < 37.5) return '◔'
  if (percent < 62.5) return '◑'
  if (percent < 87.5) return '◕'
  return '●'
}

function tone(percent: number | undefined) {
  if (percent === undefined) return 'inactive'
  if (percent < 60) return 'success'
  if (percent < 85) return 'warning'
  return 'error'
}

export function cacheLabel(expiresAt: number | undefined, at: number): string {
  if (expiresAt === undefined || expiresAt <= at) return 'cache froid'
  return `cache chaud ${Math.ceil((expiresAt - at) / 60_000)} min`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const usage = await $.session.usage()
    const g0 = toGauges(usage)
    const t0 = await $.clock.now()
    await update($, gauges, () => g0)
    await update($, fiveStart, s => nextStart(s, g0.fiveHour, g0.fiveHourResetsAt, t0))
    await update($, now, () => t0)
    $.clock.every(30_000, () => {
      void $.clock.now().then(t => update($, now, () => t))
    })

    return result
  })

  on('session.measure', async ($, e, next) => {
    const g = toGauges(e)
    const t = await $.clock.now()
    await update($, gauges, () => g)
    await update($, fiveStart, s => nextStart(s, g.fiveHour, g.fiveHourResetsAt, t))
    await update($, now, () => t)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const kind = e.origin?.kind
    if (e.command || e.isMeta || !(kind === undefined || kind === 'composer' || kind === 'sdk' || kind === 'bridge')) return next(e)

    const cache = (await $.session.usage()).promptCache
    const tokens = cache?.recacheTokens
    if (!cache || cache.isWarm || tokens === undefined || tokens < GUARD_TOKENS) return next(e)

    let choice: string
    try {
      choice = await $.ui.ask(
        `Le cache est froid : ce message va relire ${kTokens(tokens)} tokens sans cache. Que faire ?`,
        ['Envoyer quand même', 'Compacter d’abord', 'Annuler'],
      )
    } catch {
      return next(e) // nobody to ask (headless) or dialog dismissed: let it through
    }
    if (choice === 'Envoyer quand même') return next(e)

    const text = e.text
    void (async () => {
      try {
        await $.clock.sleep(300)
        if (!(await $.prompt.read()).text.trim()) await $.prompt.fill({ text, mode: 'replace' })
        if (choice === 'Compacter d’abord') await compact($, text)
      } catch {
        // the session ended meanwhile: nothing to put back
      }
    })()

    return { drop: choice === 'Compacter d’abord' ? 'Compaction d’abord : ton message reste dans la zone de saisie.' : 'Envoi annulé : ton message reste dans la zone de saisie.' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const g = await read($, gauges)
    const at = (await read($, now)) || (await $.clock.now())
    const busy = await read($, isBusy)
    const { Box, Button, Text } = $.ui.resolve(e)

    const gauge = (label: string, percent: number | undefined) => (
      <Text color={tone(percent)}>
        {ring(percent)} {label} {percent === undefined ? '–' : `${Math.round(percent)}%`}{'  '}
      </Text>
    )

    const masterPrompt = async () => {
      if (await read($, isBusy)) return
      const draft = (await $.prompt.read()).text
      if (!draft.trim()) {
        $.ui.toast('Master prompt : écris d’abord un brouillon dans la zone de saisie.')
        return
      }

      await update($, isBusy, () => true)
      try {
        const r = await $.model.complete({ model: MODEL, system: SYSTEM, prompt: draft, maxTokens: 4000 })
        if (!r.isAnswered || !r.text.trim()) {
          $.ui.toast(`Master prompt : pas de réponse (${r.isAnswered ? 'vide' : r.reason}).`)
          return
        }
        if ((await $.prompt.read()).text !== draft) {
          $.ui.toast('Master prompt : le brouillon a changé entre-temps, je n’ai rien remplacé.')
          return
        }
        const filled = await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
        if (!filled.isFilled) $.ui.toast('Master prompt : impossible de remplir la zone de saisie.')
      } finally {
        await update($, isBusy, () => false)
      }
    }

    const cache = cacheLabel(g.cacheExpiresAt, at)
    const isWarm = cache.startsWith('cache chaud')
    const cold = !isWarm && g.recacheTokens !== undefined && g.recacheTokens >= GUARD_TOKENS ? ` · ${kTokens(g.recacheTokens)} à relire` : ''
    const ahead = projection(await read($, fiveStart), g.fiveHour, g.fiveHourResetsAt, at)
    const compacting = await read($, isCompacting)
    const showCompact = (g.context ?? 0) >= COMPACT_FROM && !e.props.isWorking

    return (
      <Box>
        {gauge('Contexte', g.context)}
        {gauge('5 h', g.fiveHour)}
        {ahead ? <Text color="warning">({ahead}){'  '}</Text> : null}
        {gauge('7 j', g.sevenDay)}
        <Text color={isWarm ? 'success' : 'inactive'}>{cache}{cold}{'  '}</Text>
        {showCompact ? (
          <Button
            key="compact"
            label={compacting ? 'Compaction…' : isWarm ? 'Compacter (cache chaud)' : 'Compacter'}
            onPress={async () => { await compact($, (await $.prompt.read()).text) }}
          />
        ) : null}
        <Button
          key="master"
          label={busy ? 'Master prompt…' : 'Master prompt'}
          onPress={() => void masterPrompt()}
        />
      </Box>
    )
  })
}

type Engine = EngineInterface

/** Compacts between turns, keeping what the next request (the draft) needs. */
export async function compact($: Engine, draft: string): Promise<void> {
  if (await read($, isCompacting)) return
  await update($, isCompacting, () => true)
  try {
    const instructions = draft.trim()
      ? `Garde en priorité tout ce qui sert à la prochaine demande de l'utilisateur : « ${draft.trim()} ». Garde aussi les décisions prises, les fichiers modifiés et les tâches ouvertes.`
      : `Garde les décisions prises, les fichiers modifiés, les tâches ouvertes et la prochaine étape.`
    const r = await $.session.compact({ instructions })
    if ('skip' in r && r.skip) $.ui.toast(`Compaction non faite : ${r.skip}`)
    else if ('tokensBefore' in r && r.tokensBefore && r.tokensAfter) $.ui.toast(`Compacté : ${kTokens(r.tokensBefore)} → ${kTokens(r.tokensAfter)}`)
    else $.ui.toast('Compaction faite.')
  } catch (err) {
    $.ui.toast(`Compaction impossible : ${String(err)}`)
  } finally {
    await update($, isCompacting, () => false)
  }
}
