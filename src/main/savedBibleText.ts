/**
 * savedBibleText.ts — a saved service or queue keeps its own copy of each Bible passage's text (its `slides`). One saved on a computer whose
 * Bible still carried the translators' marginal notes keeps them ("…Holy Ghost: teach: or, make disciples, or, Christians of all nations")
 * after the Bible itself is cleaned (bibleUpgrade.ts). When such a service is opened, a page whose text is the verse from the Bible with a
 * note after it gets the note taken off. Only that: a page that is not the Bible's verse with a note after it is left exactly as it was,
 * and the file on disk is changed only if the operator saves again.
 */

/** the Bible's text of one verse, or null when it is not there */
export type VerseText = (translation: string, book: number, chapter: number, verse: number) => string | null

interface SavedSlide { text?: unknown; marker?: unknown }
interface SavedItem { kind?: unknown; translation?: unknown; bookNum?: unknown; chapter?: unknown; slides?: unknown }

/** The page's text without a note after it, or null when it has none. A page is the whole verse, or for a long verse its last part. A
 *  saved page that is the whole verse and more can only have a note after it (a page is made from the verse alone), so the rest goes; on
 *  the last part of a verse the rest goes only when it starts as a note does ("word: …", "word; or, …", "word or, …"). */
export function withoutNote(page: string, verse: string): string | null {
  if (!page || !verse || verse.includes(page)) return null
  if (page.startsWith(verse + ' ')) return verse
  for (let i = page.lastIndexOf(' '); i > 0; i = page.lastIndexOf(' ', i - 1)) {
    const kept = page.slice(0, i).trimEnd()
    const tail = page.slice(i + 1)
    if (!/^[^:;]{1,40}[:;] |^\S+ or, /.test(tail)) continue
    if (kept.length >= 20 && verse.endsWith(kept)) return kept
  }
  return null
}

/** `items` as read from a service file or queue.json, with notes taken off its Bible pages; the same array, changed in place. */
export function trimSavedBibleNotes<T>(items: T, verseText: VerseText): { items: T; trimmed: number } {
  let trimmed = 0
  if (!Array.isArray(items)) return { items, trimmed }
  for (const raw of items as unknown[]) {
    const it = raw as SavedItem
    if (!it || it.kind !== 'bible' || !Array.isArray(it.slides)) continue
    if (typeof it.translation !== 'string' || typeof it.bookNum !== 'number' || typeof it.chapter !== 'number') continue
    for (const s of it.slides as SavedSlide[]) {
      if (!s || typeof s.text !== 'string') continue
      const m = /^(\d+)[a-z]?$/.exec(String(s.marker ?? ''))
      if (!m) continue
      let verse: string | null = null
      try { verse = verseText(it.translation, it.bookNum, it.chapter, Number(m[1])) } catch { verse = null }
      if (!verse) continue
      const kept = withoutNote(s.text, verse)
      if (kept != null) { s.text = kept; trimmed++ }
    }
  }
  return { items, trimmed }
}
