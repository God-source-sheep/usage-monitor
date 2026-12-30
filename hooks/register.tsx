import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Limit, Reading } from '../types'
import { mascotSvg, mascotText } from './mascot'
import { current, fromApp, fromSession, moodOf, untilReset } from './usage'
import type { Mood } from './usage'

const PANE = 'usage-monitor'
const PANE_ARGS = { id: PANE, title: 'Usage', rows: 9, columns: 34 } as const
const NONE: Reading = { source: 'none' }
const reading = atom({ plugin: 'usage-monitor', key: 'reading' } as const, NONE, {
  shape: 'reading-1',
})

const COLOR: Record<Mood, string> = {
  relaxed: 'success',
  alert: 'warning',
  worried: 'error',
  unknown: 'inactive',
}
const WORD: Record<Mood, string> = {
  relaxed: 'Relaxed',
  alert: 'Alert',
  worried: 'Worried',
  unknown: "Can't tell",
}

/** The desktop app's live, account-wide limits; absent in a plain terminal. */
const askApp = async ($: EngineInterface): Promise<Reading | undefined> => {
  try {
    const { content } = await $.mcp.call('ccd_session_mgmt', 'get_usage')
    for (const block of content) {
      const found =
        block.type === 'text' && typeof block.text === 'string'
          ? fromApp(block.text)
          : undefined
      if (found) return found
    }
  } catch {
    // Not in the app, or it could not answer: the session's reading is next.
  }

  return undefined
}

const askSession = async ($: EngineInterface): Promise<Reading | undefined> => {
  try {
    return fromSession((await $.session.usage()).rateLimits)
  } catch {
    return undefined
  }
}

/** Reads both real sources, live first. Neither answering stores "none". */
const refresh = async ($: EngineInterface) => {
  const next = (await askApp($)) ?? (await askSession($)) ?? NONE
  await update($, reading, () => next)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'usage-monitor',
      description: 'Show the usage monitor beside the chat',
    })
    void $.ui.open(PANE_ARGS).catch(() => undefined)
    void refresh($)
    $.clock.every(300_000, () => void refresh($))
    // The countdowns move between readings.
    $.clock.every(30_000, () => $.ui.invalidate('ui.render'))

    return next(e)
  })

  on('command.run', { command: 'usage-monitor' }, async $ => {
    await $.ui.open(PANE_ARGS)
    await refresh($)

    return { text: 'Usage monitor opened.' }
  })

  // Raised after each turn, and when a limit moves a whole point.
  on('session.measure', async ($, e, next) => {
    void refresh($)

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text } = ui
    const isTerminal = e.surface === 'terminal'
    const now = await $.clock.now()
    const held = await read($, reading)
    const limits = [
      { name: '5-hour limit', was: held.fiveHour, limit: current(held.fiveHour, now) },
      { name: 'Weekly limit', was: held.weekly, limit: current(held.weekly, now) },
    ]
    const known = limits.flatMap(l => (l.limit ? [l.limit.percentUsed] : []))
    const mood = moodOf(known.length > 0 ? Math.max(...known) : undefined)

    const bar = (name: string, was: Limit | undefined, limit: Limit | undefined) => {
      const tone = COLOR[moodOf(limit?.percentUsed)]
      const width = Math.round(Math.min(100, Math.max(0, limit?.percentUsed ?? 0)))

      return (
        <Box flexDirection="column" gap={isTerminal ? 0 : 'xs'}>
          <Box justifyContent="space-between">
            <Text weight="medium">{name}</Text>
            <Text tabular color={limit ? tone : undefined} dimColor={!limit}>
              {limit ? `${limit.percentUsed}% used` : 'Unavailable'}
            </Text>
          </Box>
          {limit && (
            <Box
              width="100%"
              height={isTerminal ? 1 : 0.3}
              backgroundColor={isTerminal ? 'userMessageBackground' : 'promptBorder'}
            >
              {width > 0 && (
                <Box width={`${width}%`} height={isTerminal ? 1 : 0.3} backgroundColor={tone} />
              )}
            </Box>
          )}
          <Text size="caption" dimColor tabular>
            {limit
              ? untilReset(limit, now)
              : was
                ? 'This window has reset. Waiting for a new reading.'
                : "Couldn't read this limit."}
          </Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1}>
        <Box gap={2} alignItems="center">
          {'Svg' in ui ? (
            <ui.Svg
              source={mascotSvg(mood)}
              alt={`Mascot: ${WORD[mood]}`}
              width={56}
              height={56}
            />
          ) : (
            <Text color={COLOR[mood]}>{mascotText[mood]}</Text>
          )}
          <Text weight="semibold">{WORD[mood]}</Text>
        </Box>
        {known.length === 0 && held.source === 'none' ? (
          <Text>
            Can't read your usage right now. No estimates are shown; this updates
            when a real reading arrives.
          </Text>
        ) : (
          limits.map(l => bar(l.name, l.was, l.limit))
        )}
        {held.source === 'session' && (
          <Text size="caption" dimColor>
            As of Claude's last reply in this session
          </Text>
        )}
      </Box>
    )
  })
}
