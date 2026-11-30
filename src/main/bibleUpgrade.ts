/**
 * bibleUpgrade.ts — bring a computer's Bible up to the bundled one.
 *
 * library.db is copied from the bundled library once, on first run, and never again, and it also holds the songs the operator imported. A
 * computer set up before the bundled KJV was cleaned (1.1.2) still has the translators' marginal notes appended to its verses ("teach: or,
 * make disciples, or, Christians of all nations" after Matthew 28:19). They were only removed as each verse was read, by matching the way a
 * note starts, and about one in seven was missed. On start this compares the computer's Bible with the bundled one, verse by verse:
 *   - the same: nothing changes, and that is noted so the next start does not compare again (until the bundled library changes);
 *   - different: the whole library.db is first copied to library.db.bible-<date>.bak, then the Bible's three tables (translations, books,
 *     verses) are replaced by the bundled ones and the Bible search is built again, all in one transaction. The songs are not touched.
 * Any failure (a full disk, a damaged bundled file, a read-only folder) leaves the Bible exactly as it was; the caller logs it.
 * It opens the library on a connection of its own and closes it before the app opens the library (as sermonDbUpgrade.ts does).
 */
import Database from 'better-sqlite3'
import fs from 'fs'
import { dirname } from 'path'
import { gunzipSync } from 'zlib'
import { initLibrarySchema } from './librarySchema'

/** Room kept free beyond the bundled file and the copy (SQLite's own journal while the verses are replaced). */
const DISK_HEADROOM = 64 * 1024 * 1024
const MARK = 'bible_matches_bundled'

export interface BibleUpgradeResult { replaced: boolean; changedVerses?: number; backup?: string; reason?: string }

const TRIGGERS = `
  CREATE TRIGGER IF NOT EXISTS bible_verses_ai AFTER INSERT ON bible_verses BEGIN
    INSERT INTO bible_verses_fts(rowid, text) VALUES (new.id, new.text);
  END;
  CREATE TRIGGER IF NOT EXISTS bible_verses_ad AFTER DELETE ON bible_verses BEGIN
    INSERT INTO bible_verses_fts(bible_verses_fts, rowid, text) VALUES('delete', old.id, old.text);
  END;`

/** `dbPath` is the library file, `bundledGz` the bundled library.db.gz. */
export function upgradeBible(dbPath: string, bundledGz: string | undefined, now = new Date()): BibleUpgradeResult {
  if (!bundledGz || !fs.existsSync(bundledGz)) return { replaced: false, reason: 'no bundled library' }
  if (!fs.existsSync(dbPath)) return { replaced: false, reason: 'no library yet' }
  const db = new Database(dbPath)
  try {
    initLibrarySchema(db)
    return upgradeOpen(db, dbPath, bundledGz, now)
  } finally {
    db.close()
  }
}

function upgradeOpen(db: Database.Database, dbPath: string, bundledGz: string, now: Date): BibleUpgradeResult {
  db.exec('CREATE TABLE IF NOT EXISTS library_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  // the bundled file's size names it: the same release's library is compared once, a later release's again
  const stamp = String(fs.statSync(bundledGz).size)
  const marked = db.prepare('SELECT value FROM library_meta WHERE key = ?').get(MARK) as { value: string } | undefined
  if (marked?.value === stamp) return { replaced: false, reason: 'already compared' }
  const mark = (): void => { db.prepare('INSERT OR REPLACE INTO library_meta (key, value) VALUES (?, ?)').run(MARK, stamp) }

  const tmp = `${dbPath}.bundled-bible`
  fs.rmSync(tmp, { force: true })
  let attached = false
  try {
    const raw = gunzipSync(fs.readFileSync(bundledGz))
    const free = (() => { try { const s = fs.statfsSync(dirname(dbPath)); return Number(s.bavail) * Number(s.bsize) } catch { return Infinity } })()
    const ownSize = (() => { try { return fs.statSync(dbPath).size } catch { return 0 } })()
    if (free < raw.length + ownSize + DISK_HEADROOM) return { replaced: false, reason: 'not enough disk space' }
    fs.writeFileSync(tmp, raw)
    db.prepare('ATTACH DATABASE ? AS bundled').run(tmp)
    attached = true
    const count = (sql: string): number => (db.prepare(sql).get() as { n: number }).n
    // asked of its table list first: a query on a table that is not there fails while it is being prepared, and is never run
    const bibleTables = count("SELECT COUNT(*) AS n FROM bundled.sqlite_master WHERE type = 'table' AND name IN ('bible_translations', 'bible_books', 'bible_verses')")
    if (bibleTables < 3 || count('SELECT COUNT(*) AS n FROM bundled.bible_verses') === 0) return { replaced: false, reason: 'the bundled library has no Bible' }
    // verses that differ, or that only one side has; and the books and translations they are listed under
    const changedVerses =
      count(`SELECT COUNT(*) AS n FROM bundled.bible_verses b LEFT JOIN main.bible_verses m USING (translation, book, chapter, verse)
             WHERE m.text IS NULL OR m.text <> b.text`) +
      count(`SELECT COUNT(*) AS n FROM main.bible_verses m LEFT JOIN bundled.bible_verses b USING (translation, book, chapter, verse)
             WHERE b.text IS NULL`)
    const otherChanges =
      count('SELECT COUNT(*) AS n FROM (SELECT * FROM bundled.bible_translations EXCEPT SELECT * FROM main.bible_translations)') +
      count('SELECT COUNT(*) AS n FROM (SELECT * FROM main.bible_translations EXCEPT SELECT * FROM bundled.bible_translations)') +
      count('SELECT COUNT(*) AS n FROM (SELECT * FROM bundled.bible_books EXCEPT SELECT * FROM main.bible_books)') +
      count('SELECT COUNT(*) AS n FROM (SELECT * FROM main.bible_books EXCEPT SELECT * FROM bundled.bible_books)')
    if (changedVerses === 0 && otherChanges === 0) {
      mark()
      return { replaced: false, changedVerses: 0, reason: 'already the same' }
    }

    // the whole file, songs and all, as it was
    const backup = `${dbPath}.bible-${now.toISOString().slice(0, 10)}.bak`
    if (!fs.existsSync(backup)) db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`)

    db.transaction(() => {
      // the search index is emptied and built once at the end, rather than updated row by row
      db.exec(`INSERT INTO bible_verses_fts(bible_verses_fts) VALUES('delete-all');
               DROP TRIGGER IF EXISTS bible_verses_ai;
               DROP TRIGGER IF EXISTS bible_verses_ad;
               DELETE FROM main.bible_verses;
               DELETE FROM main.bible_books;
               DELETE FROM main.bible_translations;
               INSERT INTO main.bible_translations (code, name, sort_order) SELECT code, name, sort_order FROM bundled.bible_translations;
               INSERT INTO main.bible_books (num, name, abbrev) SELECT num, name, abbrev FROM bundled.bible_books;
               INSERT INTO main.bible_verses (id, translation, book, chapter, verse, text)
                 SELECT id, translation, book, chapter, verse, text FROM bundled.bible_verses;
               INSERT INTO bible_verses_fts(bible_verses_fts) VALUES('rebuild');
               ${TRIGGERS}`)
      mark()
    })()
    return { replaced: true, changedVerses, backup }
  } finally {
    if (attached) { try { db.prepare('DETACH DATABASE bundled').run() } catch { /* closed with the database */ } }
    try { fs.rmSync(tmp, { force: true }) } catch { /* removed on the next start */ }
  }
}
