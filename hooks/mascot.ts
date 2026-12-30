import type { Mood } from './usage'

const INK = '#3b2a23'
const BODY: Record<Mood, string> = {
  relaxed: '#7fb77e',
  alert: '#e8b04a',
  worried: '#e0705c',
  unknown: '#a3a099',
}
const line = (d: string) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`
const eye = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + 1}" cy="${y - 1.3}" r="1.1" fill="#fff"/>`

const FACE: Record<Mood, string> = {
  // Eyes closed, easy smile.
  relaxed: line('M20 34q4 4 8 0') + line('M36 34q4 4 8 0') + line('M26 42q6 5 12 0'),
  // Eyes wide, brows up, small flat mouth.
  alert:
    eye(24, 34, 4) + eye(40, 34, 4) +
    line('M20 25q4-3 8-1') + line('M36 24q4-2 8 1') + line('M28 44h8'),
  // Brows pinched, wobbly frown, a drop of sweat.
  worried:
    eye(24, 35, 3.2) + eye(40, 35, 3.2) +
    line('M19 29l8-4') + line('M45 29l-8-4') + line('M25 46q3.5-5 7-2t7 1') +
    '<path d="M53 17q5 7 0 9q-5-2 0-9z" fill="#6db3e8"/>',
  // Blank dots: there is nothing to react to.
  unknown: eye(24, 35, 2.4) + eye(40, 35, 2.4) + line('M29 44h6'),
}

/** A round sprout creature; its color and face follow the mood. */
export const mascotSvg = (mood: Mood): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="56" height="56">` +
  `<path d="M32 16V9" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>` +
  `<path d="M32 9q-8-7-12 0q6 5 12 0zM32 9q8-7 12 0q-6 5-12 0z" fill="#5c9a5b"/>` +
  `<ellipse cx="24" cy="58" rx="5" ry="3" fill="${INK}"/><ellipse cx="40" cy="58" rx="5" ry="3" fill="${INK}"/>` +
  `<path d="M32 15c15 0 23 10 23 23s-9 20-23 20S9 51 9 38s8-23 23-23z" fill="${BODY[mood]}"/>` +
  `${FACE[mood]}</svg>`

/** The same faces where a surface draws no Svg. */
export const mascotText: Record<Mood, string> = {
  relaxed: '( ^‿^ )',
  alert: '( o_o )',
  worried: '( >﹏< )',
  unknown: '( ·_· )',
}
