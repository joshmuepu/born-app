import { describe, it, expect } from 'vitest'
import { trimSavedBibleNotes, withoutNote } from '../../main/savedBibleText'

// A service saved while the Bible still carried the translators' marginal notes keeps its own copy of each passage, notes and all.
const BIBLE: Record<string, string> = {
  'KJV 40:28:19': 'Go ye therefore, and teach all nations, baptizing them in the name of the Father, and of the Son, and of the Holy Ghost:',
  'KJV 1:4:23': 'And Lamech said unto his wives, Adah and Zillah, Hear my voice; ye wives of Lamech, hearken unto my speech: for I have slain a man to my wounding, and a young man to my hurt.',
  'KJV 43:3:16': 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'
}
const verseText = (t: string, b: number, c: number, v: number): string | null => BIBLE[`${t} ${b}:${c}:${v}`] ?? null
const bible = (bookNum: number, chapter: number, slides: Array<{ text: string; marker: string }>): Record<string, unknown> =>
  ({ kind: 'bible', id: 'b-1', translation: 'KJV', reference: 'x', bookNum, chapter, verseStart: 1, verseEnd: 1, slides })

describe('a saved passage with a note after the verse', () => {
  it('Matthew 28:19 as it was projected: the note is taken off', () => {
    const items = [bible(40, 28, [{ text: BIBLE['KJV 40:28:19'] + ' teach: or, make disciples, or, Christians of all nations', marker: '19' }])]
    expect(trimSavedBibleNotes(items, verseText).trimmed).toBe(1)
    expect((items[0].slides as Array<{ text: string }>)[0].text).toBe(BIBLE['KJV 40:28:19'])
  })
  it('two notes after one verse are both taken off', () => {
    expect(withoutNote(BIBLE['KJV 1:4:23'] + ' I have: or, I would slay a man in my wound, etc to my hurt: or, in my hurt', BIBLE['KJV 1:4:23'])).toBe(BIBLE['KJV 1:4:23'])
  })
  it('a long verse split over two pages: the note is taken off its last page only', () => {
    const v = BIBLE['KJV 1:4:23'], cut = v.indexOf('for I have')
    const items = [bible(1, 4, [{ text: v.slice(0, cut).trim(), marker: '23a' }, { text: v.slice(cut) + ' hurt: or, in my hurt', marker: '23b' }])]
    expect(trimSavedBibleNotes(items, verseText).trimmed).toBe(1)
    expect((items[0].slides as Array<{ text: string }>).map((s) => s.text)).toEqual([v.slice(0, cut).trim(), v.slice(cut)])
  })
})

describe('everything else is left exactly as it was', () => {
  it('a passage that is the clean verse', () => {
    const items = [bible(43, 3, [{ text: BIBLE['KJV 43:3:16'], marker: '16' }])]
    expect(trimSavedBibleNotes(items, verseText).trimmed).toBe(0)
  })
  it('text that is not the Bible’s verse with a note after it: another wording, or the last part of a verse with words after it that are not a note', () => {
    expect(withoutNote('For God so loved the world, that he gave his one and only Son', BIBLE['KJV 43:3:16'])).toBeNull()
    expect(withoutNote('that whosoever believeth in him should not perish, but have everlasting life. Amen and amen', BIBLE['KJV 43:3:16'])).toBeNull()
  })
  it('notes that start with a semicolon or have no colon are taken off a whole verse too', () => {
    expect(withoutNote(BIBLE['KJV 43:3:16'] + ' life; or, light', BIBLE['KJV 43:3:16'])).toBe(BIBLE['KJV 43:3:16'])
    expect(withoutNote(BIBLE['KJV 43:3:16'] + ' many ancient copies add these words', BIBLE['KJV 43:3:16'])).toBe(BIBLE['KJV 43:3:16'])
  })
  it('a verse the Bible does not have, an item that is not a Bible passage, and a file that is not a list', () => {
    const song = { kind: 'song', slides: [{ text: 'Placeholder words: or, more', marker: '1' }] }
    const items = [bible(43, 4, [{ text: 'Placeholder verse: or, a note', marker: '99' }]), song]
    expect(trimSavedBibleNotes(items, verseText).trimmed).toBe(0)
    expect(song.slides[0].text).toBe('Placeholder words: or, more')
    expect(trimSavedBibleNotes({ not: 'a list' }, verseText).trimmed).toBe(0)
  })
  it('a lookup that fails leaves the page as it was', () => {
    const items = [bible(40, 28, [{ text: BIBLE['KJV 40:28:19'] + ' teach: or, make disciples', marker: '19' }])]
    expect(trimSavedBibleNotes(items, () => { throw new Error('closed') }).trimmed).toBe(0)
  })
})
