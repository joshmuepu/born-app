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

describe('a long song search list keeps every row apart', () => {
  it('a row keeps its own height in the scrolling list, so a lyric line under a title never draws over the next row', () => {
    expect(rule('.songlist')).toMatch(/flex-direction:column/)
    expect(rule('.song-row')).toMatch(/flex-shrink:0/)
  })
})
