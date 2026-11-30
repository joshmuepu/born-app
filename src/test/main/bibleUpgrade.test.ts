import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import fs, { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { gzipSync } from 'zlib'
import { upgradeBible } from '../../main/bibleUpgrade'
import { initLibrarySchema } from '../../main/librarySchema'

// A computer set up before the bundled KJV was cleaned still had the translators' marginal notes after its verses, and only about six in
// seven were taken off when the verse was read. Matthew 28:19 was projected in a service as "…of the Holy Ghost: teach: or, make
// disciples, or, Christians of all nations". The bundled library is the clean one; library.db is copied from it only once.
const CLEAN: Array<[string, number, number, number, string]> = [
  ['KJV', 40, 28, 19, 'Go ye therefore, and teach all nations, baptizing them in the name of the Father, and of the Son, and of the Holy Ghost:'],
  ['KJV', 44, 4, 1, 'And as they spake unto the people, the priests, and the captain of the temple, and the Sadducees, came upon them,'],
  ['KJV', 43, 3, 16, 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'],
  ['WEB', 43, 3, 16, 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.']
]
const NOTES: Record<string, string> = {
  'KJV 40:28:19': ' teach: or, make disciples, or, Christians of all nations',
  'KJV 44:4:1': ' captain: or, ruler'
}

function library(path: string, withNotes: boolean, songs: Array<[string, string]>): void {
  const d = new Database(path)
  initLibrarySchema(d)
  d.prepare("INSERT INTO bible_translations (code, name, sort_order) VALUES ('KJV', 'King James Version', 1), ('WEB', 'World English Bible', 2)").run()
  d.prepare("INSERT INTO bible_books (num, name, abbrev) VALUES (40, 'Matthew', 'Matt'), (43, 'John', 'John'), (44, 'Acts', 'Acts')").run()
  for (const [t, b, c, v, text] of CLEAN) {
    d.prepare('INSERT INTO bible_verses (translation, book, chapter, verse, text) VALUES (?, ?, ?, ?, ?)').run(t, b, c, v, text + (withNotes ? NOTES[`${t} ${b}:${c}:${v}`] ?? '' : ''))
  }
  for (const [title, words] of songs) {
    const id = d.prepare("INSERT INTO songs (title, source, search_body) VALUES (?, 'import', ?)").run(title, `${title} ${words}`).lastInsertRowid
    d.prepare('INSERT INTO song_slides (song_id, slide_index, label, text) VALUES (?, 0, ?, ?)').run(id, 'Verse 1', words)
  }
  d.close()
}

let dir: string, path: string, gz: string, db: Database.Database
const verse = (t: string, b: number, c: number, v: number): string =>
  (db.prepare('SELECT text FROM bible_verses WHERE translation = ? AND book = ? AND chapter = ? AND verse = ?').get(t, b, c, v) as { text: string }).text
const search = (q: string): number => (db.prepare('SELECT COUNT(*) AS n FROM bible_verses_fts WHERE bible_verses_fts MATCH ?').get(q) as { n: number }).n
const songs = (): unknown[] => db.prepare('SELECT s.id, s.title, s.source, s.search_body, ss.label, ss.text FROM songs s JOIN song_slides ss ON ss.song_id = s.id ORDER BY s.id').all()
const when = new Date('2026-11-30T12:00:00Z')

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'born-bible-'))
  path = join(dir, 'library.db')
  library(path, true, [['Invented Song', 'Placeholder words for the first verse'], ['Another Invented Song', 'More placeholder words']])
  const bundled = join(dir, 'bundled.db')
  library(bundled, false, [['A Bundled Song', 'Bundled placeholder words']])
  gz = join(dir, 'library.db.gz')
  writeFileSync(gz, gzipSync(readFileSync(bundled)))
  db = new Database(path)
  initLibrarySchema(db)
})
afterEach(() => {
  try { db.close() } catch { /* closed */ }
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('a Bible with the marginal notes is replaced by the bundled one', () => {
  it('every verse is now the bundled one: Matthew 28:19 ends at "Holy Ghost:", and Acts 4:1 has no "captain: or, ruler"', () => {
    const r = upgradeBible(db, path, gz, when)
    expect(r).toMatchObject({ replaced: true, changedVerses: 2 })
    for (const [t, b, c, v, text] of CLEAN) expect(verse(t, b, c, v)).toBe(text)
  })
  it('the songs the operator imported are exactly as they were', () => {
    const before = songs()
    upgradeBible(db, path, gz, when)
    expect(songs()).toEqual(before)
    expect(songs()).toHaveLength(2)
  })
  it('Bible search finds the clean text and no longer finds the notes', () => {
    expect(search('Christians')).toBe(1)
    upgradeBible(db, path, gz, when)
    expect(search('Christians')).toBe(0)
    expect(search('ruler')).toBe(0)
    expect(search('baptizing')).toBe(1)
    expect(search('everlasting')).toBe(1)
  })
  it('search keeps working for verses added later (its triggers are back)', () => {
    upgradeBible(db, path, gz, when)
    db.prepare("INSERT INTO bible_verses (translation, book, chapter, verse, text) VALUES ('KJV', 43, 3, 17, 'For God sent not his Son into the world to condemn the world;')").run()
    expect(search('condemn')).toBe(1)
    db.prepare("DELETE FROM bible_verses WHERE translation = 'KJV' AND book = 43 AND chapter = 3 AND verse = 17").run()
    expect(search('condemn')).toBe(0)
  })
  it('the whole old file, notes and songs, is kept beside it first', () => {
    const r = upgradeBible(db, path, gz, when)
    expect(r.backup).toBe(`${path}.bible-2026-11-30.bak`)
    const old = new Database(r.backup!, { readonly: true })
    try {
      expect((old.prepare("SELECT text FROM bible_verses WHERE book = 40 AND chapter = 28 AND verse = 19").get() as { text: string }).text).toMatch(/Christians of all nations$/)
      expect((old.prepare('SELECT COUNT(*) AS n FROM songs').get() as { n: number }).n).toBe(2)
    } finally { old.close() }
  })
  it('it happens once: the next start finds it done and does not compare again', () => {
    upgradeBible(db, path, gz, when)
    expect(upgradeBible(db, path, gz, when)).toEqual({ replaced: false, reason: 'already compared' })
  })
  it('the bundled copy it worked from is removed', () => {
    upgradeBible(db, path, gz, when)
    expect(readdirSync(dir).filter((f) => f.includes('bundled-bible'))).toEqual([])
  })
})

describe('a Bible that is already the bundled one is left alone', () => {
  beforeEach(() => {
    db.close()
    fs.rmSync(path, { force: true })
    library(path, false, [['Invented Song', 'Placeholder words']])
    db = new Database(path)
    initLibrarySchema(db)
  })
  it('nothing is replaced and no copy is made, and it is noted so it is not compared again', () => {
    expect(upgradeBible(db, path, gz, when)).toMatchObject({ replaced: false, changedVerses: 0 })
    expect(existsSync(`${path}.bible-2026-11-30.bak`)).toBe(false)
    expect(upgradeBible(db, path, gz, when).reason).toBe('already compared')
  })
  it('a later release with a changed bundled library is compared again', () => {
    upgradeBible(db, path, gz, when)
    const bigger = join(dir, 'bigger.db')
    library(bigger, false, [['A Bundled Song', 'Bundled placeholder words'], ['A Second Bundled Song', 'More bundled words']])
    writeFileSync(gz, gzipSync(readFileSync(bigger)))
    expect(upgradeBible(db, path, gz, when).reason).toBe('already the same')
  })
})

describe('nothing is changed when it cannot be done', () => {
  it('no bundled library', () => {
    expect(upgradeBible(db, path, undefined, when)).toEqual({ replaced: false, reason: 'no bundled library' })
    expect(verse('KJV', 40, 28, 19)).toMatch(/Christians of all nations$/)
  })
  it('a damaged bundled library: it fails, and the Bible and songs are as they were', () => {
    writeFileSync(gz, 'not a gzip file')
    const before = songs()
    expect(() => upgradeBible(db, path, gz, when)).toThrow()
    expect(verse('KJV', 40, 28, 19)).toMatch(/Christians of all nations$/)
    expect(songs()).toEqual(before)
    expect(readdirSync(dir).filter((f) => f.includes('bundled-bible'))).toEqual([])
  })
  it('a bundled library with no Bible in it does not empty this one', () => {
    const empty = join(dir, 'empty.db')
    const d = new Database(empty); initLibrarySchema(d); d.close()
    writeFileSync(gz, gzipSync(readFileSync(empty)))
    expect(upgradeBible(db, path, gz, when).reason).toBe('the bundled library has no Bible')
    expect(verse('KJV', 43, 3, 16)).toBe(CLEAN[2][4])
  })
})
