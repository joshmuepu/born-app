// @vitest-environment jsdom
/**
 * The stage text grows to fill the screen. It started at 4.2% of the screen width and at most 5 rem (80 px on a 1080-line stage) and could
 * only get smaller, so most pages stayed at that size with much of the screen empty. It now starts as large as 9% of the width, at most
 * 9 rem, and is made smaller until it fits; a song starts no larger than its longest line allows on one line, so its own line breaks stay.
 * The smallest sizes are unchanged. The page label and the song or passage sit beside the clock, and Next is a one-line cue.
 * Measured in the app on 530 bundled pages: median 77 to 88 px for songs and 80 to 109 px for Bible pages at 1920x1080, none cut.
 */
import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest'
import { render, act, cleanup } from '@testing-library/react'
import { readFileSync } from 'fs'
import { join } from 'path'
import StageApp from '../../renderer/src/StageApp'
import { stageStartRem, NEXT_BAND_VH } from '../../renderer/src/stageRoom'

const css = readFileSync(join(__dirname, '../../renderer/src/StageApp.css'), 'utf8')
const block = (sel: string): string => { const i = css.indexOf('\n' + sel + ' {'); if (i < 0) throw new Error('no rule ' + sel); return css.slice(i, css.indexOf('}', i)) }

describe('the start size', () => {
  const o = { usualRem: 5, largestRem: 9, rootPx: 16, boxWidthPx: 1800 }
  it('a Bible verse or a quote starts at the largest size and is fitted from there', () => {
    expect(stageStartRem({ ...o, widestLineAt100px: null })).toBe(9)
  })
  it('a song starts no larger than its widest line allows on one line', () => {
    // widest line 1200 px wide at 100 px: one line up to 1800 * 0.97 / 1200 * 100 = 145.5 px, 9.09 rem; capped at 9
    expect(stageStartRem({ ...o, widestLineAt100px: 1200 })).toBe(9)
    // 1600 px at 100 px: 109.1 px, 6.82 rem
    expect(stageStartRem({ ...o, widestLineAt100px: 1600 })).toBeCloseTo((1800 * 0.97 / 1600) * 100 / 16, 5)
  })
  it('a song whose lines already wrap at the usual size starts at the usual size, as before', () => {
    expect(stageStartRem({ ...o, widestLineAt100px: 4000 })).toBe(5)
  })
  it('never below the usual size, even when the largest is smaller', () => {
    expect(stageStartRem({ ...o, largestRem: 4, widestLineAt100px: null })).toBe(5)
  })
})

describe('the layout', () => {
  const W = 1920, H = 1080
  beforeAll(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: W })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: H })
  })
  afterEach(() => cleanup())
  async function show(current: Record<string, unknown>, next: Record<string, unknown> | null): Promise<void> {
    localStorage.setItem('born.stageView', 'stage')
    let push: (d: { current: unknown; next: unknown }) => void = () => {}
    Object.assign(window.electronAPI, {
      onStageUpdate: vi.fn((cb) => { push = cb; return () => {} }), onStageSetBlank: vi.fn(() => () => {}), onStageAlert: vi.fn(() => () => {}), notifyStageReady: vi.fn()
    })
    render(<StageApp />)
    await act(async () => { push({ current, next }) })
  }
  const verse = { kind: 'song', label: 'Verse 1', text: 'Invented line one\nInvented line two', reference: 'Invented Song' }
  it('the page label and the song are in the top bar beside the clock, and the text box holds only the words', async () => {
    await show(verse, null)
    const bar = document.querySelector('.stage-topbar')!
    expect(bar.querySelector('.stage-now-meta .stage-current-label')!.textContent).toBe('Verse 1')
    expect(bar.querySelector('.stage-now-meta .stage-current-ref')!.textContent).toBe('Invented Song')
    const box = document.querySelector('.stage-current')!
    expect(box.querySelector('.stage-current-label, .stage-current-ref')).toBeNull()
    expect(box.textContent).toBe('Invented line one\nInvented line two')
  })
  it('the stage starts the text larger than the old 5 rem cap', async () => {
    await show(verse, null)
    // jsdom has no layout, so nothing needs shrinking: the size is the start size
    expect(parseFloat((document.querySelector('.stage-current') as HTMLElement).style.fontSize)).toBeGreaterThan(5)
  })
  it('Next names its song only when it is another song or passage', async () => {
    await show(verse, { kind: 'song', label: 'Chorus', text: 'Invented chorus one\nInvented chorus two', reference: 'Invented Song' })
    expect(document.querySelector('.stage-next-label')!.textContent).toBe('Next · Chorus')
    cleanup()
    await show(verse, { kind: 'bible', text: 'In the beginning God created the heaven and the earth.', reference: 'Genesis 1:1 · KJV', marker: '1' })
    expect(document.querySelector('.stage-next-label .stage-next-ref')!.textContent).toBe('Genesis 1:1 · KJV')
  })
  it('Next is a one-line cue in a band of 14% of the screen height (it was 4 lines in a fifth)', () => {
    expect(NEXT_BAND_VH[0]).toBe(14)
    expect(block('.stage-next')).toMatch(/flex: 0 0 14vh;\s*height: 14vh;/)
    expect(block('.stage-next-text')).toMatch(/-webkit-line-clamp: 1;/)
  })
  it('the current text is set closer, and the clock is smaller than before', () => {
    expect(block('.stage-current-text')).toMatch(/line-height: 1\.3;/)
    expect(block('.stage-clock')).toMatch(/font-size: clamp\(1\.75rem, 2\.8vw, 3\.25rem\);/)
  })
})
