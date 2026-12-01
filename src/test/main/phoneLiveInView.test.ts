// @vitest-environment jsdom
/**
 * While a song is live, the operator can read it and still reach the rest of the service: the live text keeps the song's own lines, the
 * phone's Queue view keeps its queue strip on the screen, a long song search list keeps every row apart, and the tablet goes on showing
 * what is on screen while the operator searches. jsdom does no layout, so the layout rules are checked in the page's own stylesheet;
 * the real sizes were measured in the app at 360x640, 390x844 and 430x932.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { APP_CSS } from '../../main/remoteAssets'
import { loadPhonePage, settle, song } from './phonePage'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

/** the declarations of a top-level rule, by its exact selector */
function rule(selector: string): string {
  const at = APP_CSS.split('\n').find((l) => l.startsWith(selector + '{'))
  if (!at) throw new Error('no rule for ' + selector)
  return at.slice(selector.length + 1, at.lastIndexOf('}'))
}

const queue = [song('a', 'Morning Song', 3), song('b', 'Evening Song', 4)]
const verse = 'Evening Song verse 2 line one\nA second line we made up\nA third line\nAnd a last line'
const live: Record<string, unknown> = {
  queue, activeIndex: 1, activeSlide: 1, blanked: false, bibleTranslation: 'KJV',
  onScreen: { kind: 'song', text: verse, reference: 'Evening Song', nextText: 'Evening Song verse 3 line one\nA second line' }
}

describe('the live text keeps the song’s own lines', () => {
  it('on the phone and the tablet, the words on screen and the Next words break where the song breaks', () => {
    expect(rule('.now-text')).toMatch(/white-space:pre-line/)
    expect(rule('.next-card .next-text-lg')).toMatch(/white-space:pre-line/)
    expect(rule('  .preview-next-box .next-text')).toMatch(/white-space:pre-line/)
  })
  it('the phone’s live card holds the text with its line breaks', async () => {
    const { page } = loadPhonePage({ state: live })
    await page.poll(); await settle(100)
    expect(document.querySelector('.now-card.perf .now-text')!.textContent).toBe(verse)
  })
})

describe('the phone’s Queue view keeps the queue strip on the screen', () => {
  it('the live card takes the room left, never less than its old size, instead of a fixed height', () => {
    expect(rule('.now-card.perf')).not.toMatch(/(^|;)\s*height:/)
    expect(rule('.now-card.perf')).toMatch(/flex:1 1 0/)
    expect(rule('.now-card.perf')).toMatch(/min-height:min\(28vh, 236px\)/)
  })
  it('the Next card is a glimpse, at most 12vh, and no longer at least 21vh', () => {
    expect(rule('.next-card')).toMatch(/max-height:12vh/)
    expect(rule('.next-card')).not.toMatch(/min-height:21vh/)
  })
  it('the header and the strip keep their size; the live part only grows', () => {
    expect(rule('#queueHeaderSlot,#queuePerfStrip')).toMatch(/flex-shrink:0/)
    expect(rule('#queuePerfNow')).toMatch(/flex:1 0 auto/)
  })
  it('the strip lists every queue item while a song is live', async () => {
    const { page } = loadPhonePage({ state: live })
    await page.poll(); await settle(100)
    const view = document.getElementById('view-queue')!
    expect([...view.children].map((c) => c.id)).toEqual(['queueHeaderSlot', 'queuePerfNow', 'queuePerfStrip'])
    expect([...document.querySelectorAll('#queuePerfStrip .qstrip-card .qstrip-title')].map((e) => e.textContent)).toEqual(['Morning Song', 'Evening Song'])
  })
})

describe('a long song search list keeps every row apart', () => {
  it('a row keeps its own height in the scrolling list, so a lyric line under a title never draws over the next row', () => {
    expect(rule('.songlist')).toMatch(/flex-direction:column/)
    expect(rule('.song-row')).toMatch(/flex-shrink:0/)
  })
})

describe('the tablet goes on showing what is on screen while the operator searches', () => {
  for (const tab of ['songs', 'bible', 'sermons']) {
    it(`${tab}, nothing picked: the right pane shows the live words, Next, and where a preview will appear`, async () => {
      const { page } = loadPhonePage({ wide: true, state: live })
      await page.poll(); await settle(100)
      page.setTab(tab); await settle(100)
      const pane = document.getElementById('tabletPreview')!
      expect(pane.querySelector('.preview-now .now-text')!.textContent).toBe(verse)
      expect(pane.querySelector('.preview-next-box')!.textContent).toContain('Evening Song verse 3 line one')
      expect(pane.querySelector('.preview-hint')!.textContent).toMatch(/preview it here/)
      // and it follows the screen: the next poll with another page live shows that page
      ;(live.onScreen as Record<string, unknown>).text = 'Evening Song verse 3 line one\nA second line'
      try {
        await page.poll(); await settle(100)
        expect(pane.querySelector('.preview-now .now-text')!.textContent).toBe('Evening Song verse 3 line one\nA second line')
      } finally {
        ;(live.onScreen as Record<string, unknown>).text = verse
      }
    })
  }
  it('with nothing on screen it says how to preview, as before', async () => {
    const { page } = loadPhonePage({ wide: true, state: { ...live, activeIndex: null, onScreen: null } })
    await page.poll(); await settle(100)
    page.setTab('songs'); await settle(100)
    const pane = document.getElementById('tabletPreview')!
    expect(pane.querySelector('.preview-now')).toBeNull()
    expect(pane.querySelector('.preview-empty')!.textContent).toMatch(/Select a result/)
  })
  it('a picked result still takes the pane for its preview', async () => {
    const { page } = loadPhonePage({ wide: true, state: live })
    await page.poll(); await settle(100)
    page.setTab('songs'); await settle(100)
    ;(page.state as Record<string, unknown>).selected = { kind: 'song', title: 'River Song', meta: '', payload: { songId: 7 }, slides: [{ text: 'River words', label: 'Verse 1' }] }
    page.renderTabletPreview()
    expect(document.getElementById('tabletPreview')!.querySelector('.preview-now')).toBeNull()
  })
})
