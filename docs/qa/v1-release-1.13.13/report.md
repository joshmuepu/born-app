# BORN v1 release 1.13.13: report

Released from branch `v1-phone-fixes`, cut from `main` at the 1.13.12 release report (`5199279`).

## What the release contains

**On the phone and iPad**
1. The queue strip stays on the screen while a song is live (`360eed0`). On a 390x844 phone the live card had a fixed 28vh and the Next
   card at least 21vh, which put the queue strip under the tab bar. The live card now takes the room left (never less than before), the
   Next card is at most 12vh, and the strip keeps its size. 390x844 and 430x932 fit on one screen; 360x640 still scrolls a little.
2. The live words keep a song's own line breaks (`63e26d1`).
3. Song search results with a lyric line no longer draw over each other (`3b1a279`).
4. On a tablet, the right pane shows what is on screen while the operator searches Songs, Bible or Sermons (`6606bc4`).

**On the stage monitor** (`77e2b4c`, Help sentence `6d3b242`)

5. The current text grows to fill the screen: it starts at up to 9% of the width (at most 9 rem) and is fitted down; a song starts no
   larger than its widest line allows on one line. The smallest sizes and the steps that keep a long page from being cut are unchanged.
6. The page label and the song or passage sit beside a smaller clock; Next is a one-line cue in a band of 14% of the height (it was up to
   4 lines in a fifth), naming its song only when it is another one.

**In the Bible**

7. A computer set up before the bundled KJV was cleaned (1.1.2) kept the translators' marginal notes in its library.db, and the read-time
   cleanup missed about one in seven (Matthew 28:19 was projected in a service with "teach: or, make disciples, or, Christians of all
   nations"). On start the computer's Bible is compared with the bundled one; when they differ, library.db is copied to
   `library.db.bible-<date>.bak` and the Bible's three tables are replaced in one transaction, songs untouched (`cd16242`, `245df13`).
8. A saved service or queue keeps its own copy of each passage: a note after a verse is taken off when it is opened (`87b0f78`).

The branch also holds the version and pictures (`65fcf9c`) and the changelog (`48fcd40`).

## Prechecks

- `main` was still at `5199279` when the branch was cut and at the merge; no merge into the branch was needed. The working tree was clean.
- The owner's ports 9346 and 4316 were not used. Every check ran on its own profile and test ports (14316/9376, 14336/9396), with the
  congregation and stage screens kept hidden, and stopped the apps it started. Nothing was installed on this computer; Playwright was
  restored from the local npm cache into the scratch folder, as for the earlier rounds.
- Public files: the repo's word test passes; the new commit messages, the changelog entry, the release notes and the website change
  were searched for every word the public-files rule forbids; none was found.
- **Identity, unchanged:** product name "Branham or Nothing"; app ID `com.joshmuepu.born`; remote port 4316; no protocol names. Icons:
  SHA-256 `a9dd996d` (png), `805174be` (icns), `4f3e98c7` (ico). No icon, build or workflow file changed; the only change to `package.json`
  is the version.

## Gates (on the final commit `245df13`)

| Gate | Result |
|---|---|
| `npm run typecheck` | passed |
| `npm test` (full unit suite, with its native rebuild) | 146 files, 1184/1184 passed (and 5 of 5 further runs of the suite) |
| `npm run test:runtime` | passed (song encodings on the app's runtime: 0 failed) |
| Phone: `remote-probe` / `remote-reconnect` / `phone-data-safety` / `phone-recent-songs` / `flows` | 23/23, 8/8, 49/49, 27/27, 8/8 |
| Projector and stage: `output-probe` / `slide-fit` / `stage-room` / `font-late` | 6/6, 15/15, 43/43, 10/10 |
| Operator: `operator-zoom` / `operator-sizes` | 46/46, 72/72 |
| Library: `library-upgrade` | 12/12 |
| Bible upgrade in the real app (a copy of a library set up before 1.1.2; scratch check, below) | 11/11 |
| Phone review checks: `repro-project-song` / `repro-conditions` | 144/144, 110/110 |
| Phone review checks: `flows` (Chromium, WebKit) | 62 checks, 8 failed; 62 checks, 10 failed: only the open findings below |
| Phone review checks: `resilience` (Chromium, WebKit) | 19 checks, 3 failed; 18 checks, 3 failed: MR-05, MR-08, MR-09 |
| Stage, every bundled page: `stage-pages` (on `77e2b4c`; no stage code changed after it) | 5,219 song pages and the 3,000 longest Bible pages at 1024x768, 1280x720, 1920x1080 and 3840x2160, with and without Next: 0 current pages cut, 0 Next cues cut |
| Phone and tablet sizes: `remote-viewports` (720 + 384 screens) | 0 page errors, 0 horizontal scroll; the queue strip is no longer under the tab bar at 100% on the small phones and the iPads |

**Measured stage sizes** (530 bundled pages, nothing cut before or after):

| Screen | Songs, median (10th to 90th percentile) | Bible pages, median |
|---|---|---|
| 1920x1080 | 77 → 88 px (54–80 → 73–116) | 80 → 109 px |
| 1280x720 | 49 → 59 px (34–54 → 48–77) | 54 → 73 px |

**The Bible upgrade in the real app** (an isolated profile holding a copy of a library.db set up before 1.1.2, a saved queue and a saved
service with the annotated Matthew 28:19): the log says the Bible was replaced (6,713 verses differed) and where the old file is;
Matthew 28:19 from the Bible ends at "Holy Ghost:"; the saved queue, the projected verse and the service opened from the phone show it
without the note; the service file is not changed by opening it; the 1,163 songs are the same; every KJV, WEB and ASV verse is the bundled
one; the next start does not replace it again. The trimming of saved passages was also checked on all 6,587 verses that had notes: each
comes back as the clean verse, and no clean verse is changed. This check needs that old library, so it is not in the repo.

## Release

- **Version:** 1.13.13 in `package.json` and `package-lock.json` (`65fcf9c`).
- **Help pictures:** the six with the version in the footer and the phone's Queue tab (`mobile-remote-queue.png`, now with its queue strip
  on screen) were retaken with `scripts/qa/manual-screenshots.cjs` on an isolated profile. Placeholders, invented songs and KJV text only,
  each under 300 KB (largest 280,762 bytes), each looked at before committing.
- **Help text:** the glossary's stage monitor entry now says what the Stage view shows (`6d3b242`).
- **Changelog:** `CHANGELOG.md` entry (`48fcd40`).
- **Merge commit:** `47df5ec` "Release v1.13.13" (`--no-ff`); its tree equals the branch.
- **Tag:** `v1.13.13`, annotated, "Branham or Nothing 1.13.13".
- **Release workflow:** https://github.com/joshmuepu/born-app/actions/runs/46544080911 succeeded on the first run (guard, build-db, macOS
  build, Windows build, release).
- **Release page:** https://github.com/joshmuepu/born-app/releases/tag/v1.13.13, published, not a draft and not a pre-release.

| Asset | 1.13.13 | 1.13.12 | Difference |
|---|---|---|---|
| `BORN-1.13.13-macOS-arm64.dmg` | 211,742,038 bytes | 211,785,773 | −42.7 KB |
| `BORN-1.13.13-macOS-x64.dmg` | 216,407,239 bytes | 216,421,451 | −13.9 KB |
| `BORN-1.13.13-Windows-Setup.exe` | 185,415,544 bytes | 185,445,219 | −29.0 KB |

**Why smaller by more than about 25 KB:** the Help pictures ship inside the app, and the seven retaken ones are 32,585 bytes smaller
together (today's "On this day" lists four placeholder cards where 1.13.12's pictures had seven). That accounts for the Windows installer;
the disk images move around it within their usual variation. The new code is a few kilobytes. The same three platforms; nothing missing.

**Update feed:** `api.github.com/repos/joshmuepu/born-app/releases/latest` reports `v1.13.13` with these three installers, and each
`releases/latest/download/` link serves its file. `src/main/updateCheck.ts` is unchanged; 1.13.12's own `cmpVersion` was run on the two
versions and returns 1.13.13 as newer, so 1.13.12 offers it.

**Release notes:** the workflow wrote only a "Full Changelog" link; the notes were set to the changelog entry with
`gh release edit --notes-file` (checked non-empty and starting with `## 1.13.13`) and read back: the same words, only the final newline
differs. The release page shows them.

**Website:** `joshmuepu-site` commit `442221a` "BORN 1.13.13: version, changelog entry, download links and dates", committed only after
the installers were published. It changes `born.html`, `changelog.html`, `index.html`, `netlify.toml` and `sitemap.xml`. Live within a
minute: born.html shows v1.13.13 and November 30, 2026, the home page shows BORN 1.13.13, the changelog lists v1.13.13 first, and
`/download/mac-arm`, `/download/mac-intel` and `/download/windows` redirect to the 1.13.13 installers. The word-count figure, born.html's
`datePublished` (2026-03-11) and the site's untracked `CLAUDE.md` are unchanged.

## Readings taken and deviations

- **A test process stopped now and then.** The first gate run at the release commits passed every test, but the suite's run after the
  version commit reported 1182 of 1184: the test process for `libraryRecopy.test.ts` stopped (a native assertion while cleaning up a
  database statement). Run alone it stopped in 4 of 20 runs; on `main` it passed 40 of 40, so it came from this release.
  - Cause: three tests start the library code again and again in one process, which loads the database module again each time, and
    statements made by the new Bible comparison on start were left from an earlier load. The app loads the module once.
  - Fix (`245df13`): the comparison uses a connection of its own, as the sermon upgrade does, and those three tests leave it out (it has
    its own tests). Each of the three then passed 40 of 40, and the full suite 5 of 5.
  - Because that change is on the start path, every gate above was run again on `245df13` before the merge.
- **What "the next version" includes:** the owner asked for the phone fixes, the larger stage text and the Bible fix in this release; the
  stage text and the Bible upgrade are larger changes than the usual hardening release, and were measured as described above.
- **The phone Help picture** was retaken and changed because the queue strip now shows; the old one showed the strip under the tabs.

## Taking the release out later

Revert on a branch from `main`, newest first, then release a new version:

1. `git revert 245df13 87b0f78 cd16242`: the Bible comparison and the saved-passage cleanup. A computer that has already started 1.13.13
   keeps its clean Bible (the old file is beside it as `library.db.bible-<date>.bak`).
2. `git revert 6d3b242 77e2b4c`: the Help sentence, then the stage monitor change.
3. `git revert 360eed0 6606bc4 63e26d1 3b1a279`: the phone and tablet fixes.

`git revert -m 1 47df5ec` would take out the whole round at once, but it would also set the version back, so it is not recommended.

## Not in this release

- **MR-04:** BORN answers "OK" to phone commands it could not act on; a saved service that could not be opened says "Loaded".
- **MR-05:** while the phone cannot reach BORN, the live card still reads ON SCREEN at full strength.
- **MR-06:** a song projected from Songs cannot be opened from the live card to jump to another verse.
- **MR-07:** the open Full Queue list is not refreshed and goes on marking the old live item.
- **MR-08:** turning a phone on its side with a full page open covers Next.
- **MR-09:** the phone's back button leaves the page instead of closing the open page.
- **MR-10:** a fast double tap on + Queue can add the item twice.
- **MR-11:** a key change does not update the copies of the song already in the queue.
- **MR-12:** after New service, one tap on Show screen puts the old service's last page back up.
- **MR-13:** several controls are under 44 px, including the Close (X) of every page.
- **MR-14:** the live card in the queue strip is marked only by a green outline.
- **MR-15:** Back, Next and Hide screen sit at the top of the screen, out of easy thumb reach (a layout decision).
- **MR-16:** half-typed Bible or sermon search text is lost on a tab change.
- **MR-17:** right after a switch the Queue tab can show the old item for up to a second (WebKit).
- **MR-18:** two 12 px labels are under 4.5:1 contrast.
- **MR-19:** a Remove still inside its 5 s Undo time is never sent if the page closes.
- Not a finding but still open: on the phone, an open page (a song from Songs, a queue item's page) covers the live words while it is open.

## The owner's checklist (church PC and a real phone, after updating from 1.13.12)

1. **The first start after the update:** BORN opens normally; the Service Queue, settings and imported songs are all there.
2. **Matthew 28:19 in the Bible tab:** it ends at "of the Holy Ghost:", with no note after it. Search a few verses you remember having notes.
3. **The phone, upright:** with a song live, the queue cards show above the tabs; the verse keeps its lines; search a song by a line of its
   words and the results do not overlap.
4. **The stage monitor from where the singers stand:** the words are larger, the verse name is beside the clock, and Next shows its first line.
5. **In 1.13.12, the update check offers 1.13.13.**
