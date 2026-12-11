export type Gauges = {
  context?: number
  fiveHour?: number
  sevenDay?: number
  fiveHourResetsAt?: string
  cacheExpiresAt?: number
  recacheTokens?: number
}

export type Sample = { t: number; pct: number; resetsAt?: string }

declare module 'claude-code' {
  interface PluginState {
    'master-bar': {
      gauges: Gauges
      now: number
      isBusy: boolean
      isCompacting: boolean
      fiveStart: Sample | null
    }
  }
}
