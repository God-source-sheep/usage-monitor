import type { Limit, Reading } from '../types'

export type Mood = 'relaxed' | 'alert' | 'worried' | 'unknown'

/** Relaxed under 50, alert from 50 through 80, worried above 80. */
export const moodOf = (percent: number | undefined): Mood =>
  percent === undefined
    ? 'unknown'
    : percent > 80
      ? 'worried'
      : percent >= 50
        ? 'alert'
        : 'relaxed'

const limitOf = (percent: unknown, resetsAt: unknown): Limit | undefined =>
  typeof percent === 'number' && Number.isFinite(percent)
    ? {
        percentUsed: percent,
        ...(typeof resetsAt === 'string' ? { resetsAt } : {}),
      }
    : undefined

const readingOf = (
  source: 'app' | 'session',
  fiveHour: Limit | undefined,
  weekly: Limit | undefined,
): Reading | undefined =>
  fiveHour || weekly
    ? {
        source,
        ...(fiveHour ? { fiveHour } : {}),
        ...(weekly ? { weekly } : {}),
      }
    : undefined

type AppWindow = { label?: unknown; percentUsed?: unknown; resetsAt?: unknown }

/** The desktop app's usage answer (JSON text), or undefined if it has none. */
export const fromApp = (text: string): Reading | undefined => {
  try {
    const plan = JSON.parse(text)?.plan
    if (plan?.status !== 'ok' || !Array.isArray(plan.windows)) return undefined
    const pick = (label: RegExp) => {
      const found = (plan.windows as AppWindow[]).find(
        w => typeof w?.label === 'string' && label.test(w.label),
      )

      return limitOf(found?.percentUsed, found?.resetsAt)
    }

    // The per-model weekly windows are other limits: only "all models" counts.
    return readingOf('app', pick(/^5-hour/i), pick(/^weekly.*all models/i))
  } catch {
    return undefined
  }
}

/** The windows Claude's last response reported in this session. */
export const fromSession = (
  windows: readonly { kind: string; percentUsed: number; resetsAt?: string }[],
): Reading | undefined => {
  const pick = (kind: string) => {
    const found = windows.find(w => w.kind === kind)

    return limitOf(found?.percentUsed, found?.resetsAt)
  }

  return readingOf('session', pick('five_hour'), pick('seven_day'))
}

/** A window that has since reset says nothing about the new one: drop it. */
export const current = (limit: Limit | undefined, now: number) =>
  limit?.resetsAt !== undefined && Date.parse(limit.resetsAt) <= now
    ? undefined
    : limit

export const untilReset = (limit: Limit, now: number): string => {
  const at = limit.resetsAt === undefined ? NaN : Date.parse(limit.resetsAt)
  if (Number.isNaN(at)) return 'Reset time not reported'
  const minutes = Math.max(1, Math.ceil((at - now) / 60_000))
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60

  return `Resets in ${d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`}`
}
