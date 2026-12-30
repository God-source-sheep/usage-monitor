import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import { moodOf } from './usage'

const NOW = Date.parse('2026-12-30T09:15:00Z')
const PANE = {
  plugin: 'usage-monitor',
  component: 'Pane',
  requestId: 'usage-monitor',
  props: {
    title: 'Usage',
    isFocused: false,
    bodyColumns: 34,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

const app = (five: number, week: number) =>
  JSON.stringify({
    plan: {
      status: 'ok',
      windows: [
        { label: '5-hour limit', percentUsed: five, resetsAt: '2026-12-30T14:10:00Z' },
        { label: 'Weekly · Some model', percentUsed: 99, resetsAt: '2027-01-02T10:00:00Z' },
        { label: 'Weekly · all models', percentUsed: week, resetsAt: '2027-01-02T10:00:00Z' },
      ],
    },
  })

const world = (on: On, answer: () => string | undefined, rateLimits: unknown[] = []) => {
  const clock = mock.clock(on, { now: NOW })
  on('command.register', () => ({ value: { command: 'usage-monitor' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('mcp.call', () => {
    const text = answer()
    return text === undefined
      ? { deny: 'no such server' }
      : { value: { content: [{ type: 'text', text }], isError: false } }
  })
  on('session.usage', () => ({
    value: { startedAt: NOW, context: {}, rateLimits } as never,
  }))
  return clock
}
const start = { cwd: '/', surface: 'desktop', isInteractive: true } as const

describe('mood', () => {
  test('changes at 50 and above 80', async () => {
    expect([0, 49.9, 50, 80, 80.1, 100].map(moodOf)).toEqual([
      'relaxed', 'relaxed', 'alert', 'alert', 'worried', 'worried',
    ])
    expect(moodOf(undefined)).toBe('unknown')
  })
})

for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
  for (const [five, week, word] of [[2, 0, 'Relaxed'], [12, 60, 'Alert'], [91, 40, 'Worried']] as const) {
    test(`${surface}: ${five}% and ${week}% is ${word}`, async ($, on) => {
      const clock = world(on, () => app(five, week))
      await $.session.start(start)
      await clock.settle()
      const ui = await $.ui.mount({ ...PANE, surface })
      for (const text of [word, `${five}% used`, `${week}% used`, 'Resets in 4h 55m', 'Resets in 3d 0h'])
        expect(await ui.find({ type: 'Text', text: new RegExp(`^${text}$`) })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /99%/ })).toBeUndefined()
      await ui.unmount()
    })
  }

  test(`${surface}: says so when nothing can be read`, async ($, on) => {
    const clock = world(on, () => undefined)
    await $.session.start(start)
    await clock.settle()
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /Can't read your usage/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /\d%/ })).toBeUndefined()
    await ui.unmount()
  })
}

test("falls back to the session's own reading, one limit missing", async ($, on) => {
  const clock = world(on, () => undefined, [
    { kind: 'five_hour', percentUsed: 55, resetsAt: '2026-12-30T14:10:00Z' },
  ])
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  for (const text of [/^55% used$/, /^Alert$/, /^Unavailable$/, /last reply/])
    expect(await ui.find({ type: 'Text', text })).toBeDefined()
  await ui.unmount()
})

test('a later failed reading clears the old numbers', async ($, on) => {
  let text: string | undefined = app(91, 40)
  const clock = world(on, () => text)
  await $.session.start(start)
  await clock.settle()
  text = undefined
  await clock.advance(300_000)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Can't read your usage/ })).toBeDefined()
  await ui.unmount()
})

test('a window past its reset time shows no old percent', async ($, on) => {
  const clock = world(on, () => app(91, 40))
  await $.session.start(start)
  await clock.settle()
  await clock.set(Date.parse('2026-12-30T14:11:00Z'))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  for (const text of [/^Unavailable$/, /has reset/, /^40% used$/, /^Relaxed$/])
    expect(await ui.find({ type: 'Text', text })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /91%/ })).toBeUndefined()
  await ui.unmount()
})
