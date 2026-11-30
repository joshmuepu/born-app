/**
 * remoteAssets.ts — the web remote's client: CSS, JS, manifest and service
 * worker, as plain strings served by webRemote.ts's tiny HTTP server. Kept
 * separate from webRemote.ts (routing/business-data plumbing) so the actual
 * UI is easy to read and edit on its own.
 */

export const APP_CSS = `
:root{
  --bg:#0d1117; --surface:#161b22; --surface2:#1c2230; --border:#30363d;
  --text:#e6edf3; --text2:#8b949e; --text3:#6e7681;
  --accent:#8B6FD1; --accent-hover:#9d82e0; --accent-ink:#0d1117;
  --live:#2ea043; --ok:#238636; --ok-ink:#ffffff; --warn:#e3b341; --warn-ink:#1a1200;
  --sage:#83C08E; --amber:#D9A25C; --stone:#C9C2B4;
}
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{
  background:var(--bg); color:var(--text);
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
  -webkit-tap-highlight-color:transparent;
  overscroll-behavior-y:none;
}
button{font-family:inherit;-webkit-tap-highlight-color:transparent}
input{font-family:inherit}
::-webkit-scrollbar{display:none}
mark.hl{background:rgba(139,111,209,0.38); color:inherit; border-radius:3px; padding:0 2px}

/* ── App shell: two whole shells, one shown per breakpoint ────────── */
#app{height:100vh; height:100dvh; overflow:hidden; padding-left:env(safe-area-inset-left,0px); padding-right:env(safe-area-inset-right,0px)}
#phoneShell{display:flex; flex-direction:column; height:100%}
#tabletShell{display:none; height:100%}

.topbar{
  flex-shrink:0; display:flex; align-items:center; justify-content:space-between;
  padding:calc(14px + env(safe-area-inset-top,0px)) 18px 0;
}
.brand{font-size:14px; font-weight:800; letter-spacing:0.02em; color:var(--accent); display:flex; align-items:center; gap:2px}
.brand .dot{color:var(--sage)}
.conn{display:flex; align-items:center; gap:6px; font-size:12px; font-weight:700}
.conn.ok{color:var(--live)}
.conn.bad{color:var(--text2)}
.conn .led{width:6px; height:6px; border-radius:50%; background:currentColor}

/* Persistent transport strip — on every tab. Sized for a thumb reaching across
   a phone one-handed mid-service, not a mouse: tall targets, generous gaps so
   a miss-tap can't land on the neighboring button, and Next set apart visually
   (filled) from Prev (outline) since it's the one an operator reaches for far
   more often. */
.transport{flex-shrink:0; display:flex; gap:20px; padding:14px 18px 0}
.transport button{
  flex:1; min-width:0; min-height:64px; padding:14px; border-radius:16px;
  display:flex; align-items:center; justify-content:center; gap:8px;
  background:var(--surface); border:1.5px solid var(--border); color:var(--text);
  font-size:15px; font-weight:800;
}
.transport button:active{background:var(--surface2)}
.transport button:disabled{opacity:0.4}
.transport .btn-next{background:var(--accent); border-color:var(--accent); color:var(--accent-ink)}
.transport .btn-next:active{background:var(--accent-hover)}
.transport .blank{flex:0 0 86px; min-height:64px; background:rgba(227,179,65,0.12); border-color:rgba(227,179,65,0.4); color:var(--warn)}
.transport .blank.active{background:var(--warn); color:var(--warn-ink)}
/* A narrow phone (an iPhone SE or a small Android at 150% page zoom is 240-250px wide): the three buttons share the width,
   so Blank is never pushed off the right edge. The arrows go; the words stay. */
@media (max-width: 340px){
  .transport{gap:8px; padding:14px 10px 0}
  .transport button{padding:10px 4px}
  .transport button svg{display:none}
  .transport .blank{flex:0 0 72px}
}

/* Scrolling happens on the active .view itself (not .scroll) so a tab that
   needs an internal fixed-header + independently-scrolling list (Songs, with
   its A-Z rail) has a real bounded height to flex against. */
.scroll{flex:1; overflow:hidden; display:flex; flex-direction:column; min-height:0}
.view{display:none}
.view.active{display:flex; flex-direction:column; flex:1; min-height:0; overflow-y:auto; -webkit-overflow-scrolling:touch; padding-bottom:24px}

/* Search boxes (and the compact Live Bar riding along with them) must never
   scroll out of view — pinned to the top of whichever .view is scrolling. */
.sticky-head{position:sticky; top:0; z-index:5; background:var(--bg); padding-bottom:6px}

/* ── Compact Live Bar — Sermons / Bible / Songs tabs ─────────────────
   Shows what's currently on screen while the operator searches or browses
   somewhere else, without giving up the room needed to search. Tapping it
   jumps back to the Queue tab, which is the only place content gets big. */
.livebar-slot{padding:0 18px}
.livebar{display:flex; align-items:center; gap:10px; width:100%; margin-top:10px; padding:10px 12px; border-radius:12px; background:var(--surface); border:1px solid var(--border); border-left:3px solid var(--live); text-align:left; transition:border-color .2s}
.livebar--blanked{border-left-color:var(--warn)}
.livebar:active{background:var(--surface2)}
.livebar svg{flex-shrink:0; color:var(--text2)}
.livebar-dot{width:7px; height:7px; border-radius:50%; background:var(--live); box-shadow:0 0 0 3px rgba(46,160,67,0.22); flex-shrink:0}
.livebar-dot--blanked{background:var(--warn); box-shadow:0 0 0 3px rgba(227,179,65,0.22)}
.livebar-body{flex:1; min-width:0}
.livebar-ref{font-size:12px; font-weight:800; letter-spacing:0.05em; color:var(--live)}
.livebar--blanked .livebar-ref{color:var(--warn)}
.livebar-text{font-size:13px; color:var(--text); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-top:1px; transition:opacity .2s}
.livebar--blanked .livebar-text{opacity:0.6}

/* ── Queue tab: "performance mode" ───────────────────────────────────
   The song leader reads from this device, so what's on screen now
   dominates the screen; what's next is clearly visible but visually
   muted; everything else collapses into a small horizontal strip. */
/* flex-wrap, not a shrinking/ellipsized label — same call as desktop's
 * .queue-header: "SERVICE QUEUE" should always read in full, and an action
 * button's own label should never be the thing that loses text either, so
 * if the row is ever tight the button group wraps to its own line instead
 * of either side being truncated. Role-gating already means most phones
 * never see a file-actions row at all; this is the fallback for Operator's
 * own 3-button row on a narrow or zoomed screen. */
.queue-header-row{display:flex; align-items:center; justify-content:space-between; padding:16px 18px 0; flex-wrap:wrap}
.queue-header-row .qh-label{margin:0; white-space:nowrap; font-size:12px; font-weight:700; letter-spacing:0.06em; color:var(--text2)}
.queue-file-actions{display:flex; gap:6px; flex-shrink:0}
.filebtn{
  display:flex; align-items:center; gap:5px; padding:0 12px; height:36px;
  border-radius:10px; background:var(--surface); border:1px solid var(--border); color:var(--text2);
  font-size:12.5px; font-weight:700;
}
.filebtn:active{background:var(--surface2)}
.filebtn--active{background:var(--accent); border-color:var(--accent); color:var(--accent-ink)}
/* This phone's own prepared list — build privately, send as one batch. */
.draft-pill{
  display:flex; align-items:center; gap:6px; margin:8px 18px 0; padding:8px 14px;
  border-radius:11px; background:rgba(139,111,209,0.14); border:1px solid rgba(139,111,209,0.4);
  color:var(--accent); font-size:13px; font-weight:700; align-self:flex-start;
 min-height:44px}
.draft-pill:active{background:rgba(139,111,209,0.22)}
.draft-pill-count{
  display:inline-flex; align-items:center; justify-content:center; min-width:18px; height:18px;
  padding:0 5px; border-radius:9px; background:var(--accent); color:var(--accent-ink); font-size:12px;
}
.btn-draft{
  width:100%; padding:13px; border-radius:12px; background:var(--surface);
  border:1px solid var(--accent); color:var(--accent); font-size:14px; font-weight:700;
  display:flex; align-items:center; justify-content:center; gap:6px;
}
.btn-draft:active{background:var(--surface2)}
.link-btn{background:none; border:none; color:var(--accent); font-size:inherit; font-weight:700; padding:0}
/* Legacy icon-only button, kept for call sites elsewhere in the sheet UI. */
.iconbtn{
  display:flex; align-items:center; justify-content:center; width:36px; height:36px;
  border-radius:10px; background:var(--surface); border:1px solid var(--border); color:var(--text2);
}
.iconbtn:active{background:var(--surface2)}

.queue-empty-card{margin:14px 18px 0; padding:28px 20px; border-radius:14px; border:1.5px dashed var(--border); background:rgba(255,255,255,0.02); text-align:center; color:var(--text2); font-size:14px; line-height:1.5}

.now-card{margin:14px 18px 0; border-radius:14px; background:var(--surface); border:1px solid var(--border); overflow:hidden}
.now-card-body{padding:14px}
/* flex-wrap so a long reference (title + date + marker) drops to its own
   full-width line on a narrow phone instead of squeezing into a mid-word
   wrap beside the label — found during a broad QA pass, not a regression
   from any single change. */
.now-head{display:flex; align-items:center; flex-wrap:wrap; gap:2px 6px; margin:14px 18px 8px}
.now-dot{width:6px; height:6px; border-radius:50%; background:var(--live); box-shadow:0 0 0 3px rgba(46,160,67,0.22); flex-shrink:0}
.now-dot--blanked{background:var(--warn); box-shadow:0 0 0 3px rgba(227,179,65,0.22)}
.now-label{font-size:12px; font-weight:800; letter-spacing:0.06em; color:var(--live); flex-shrink:0}
.now-label--blanked{color:var(--warn)}
.now-ref{margin-left:auto; font-size:12px; font-family:ui-monospace,monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%}
/* font-size: inherit, not a fixed px, is load-bearing — fitLiveText() sets
   the size on this element's ancestor (.now-card-body or .preview-now) and
   expects the text to scale with it. A fixed value here silently pinned the
   text to 19px forever: the container's font-size kept changing (visible in
   dev tools) but nothing on screen ever did, because this rule always won
   the cascade over inheriting that value. */
/* pre-line: a song page shows its own lines, as on the projector, not one run-on paragraph */
.now-text{font-size:inherit; line-height:1.5; color:var(--text); white-space:pre-line}

/* Fixed, compact — content is always one bounded slide (a sermon paragraph,
   a Bible verse, a song section) now, never the old multi-paragraph blob
   this used to be sized for. fitLiveText() sets the actual font-size; this
   is just its ceiling and the box's height. overflow-y:auto stays as a
   last-resort safety net, not the primary fit mechanism. A colored left
   edge (green live, amber blanked) is a second, independent read on the
   state — registers from the card's silhouette alone, not just the dot. */
/* The phone's Queue view is one screen: the header and the queue strip keep their size, and the live card takes the room left, never
   less than its old size (28vh, at most 236px), with the Next card under it at most 12vh: the words on screen come first, Next is a
   glimpse. Before, the card had a fixed 28vh and the Next card at least 21vh, so on a 390x844 phone the queue strip sat under the tab
   bar and could only be reached by scrolling the live text away. Only a phone too short for all of it still scrolls. */
#queueHeaderSlot,#queuePerfStrip{flex-shrink:0}
#queuePerfNow{flex:1 0 auto; display:flex; flex-direction:column}
#queuePerfNow .now-head{flex-shrink:0}
.now-card.perf{flex:1 1 0; min-height:min(28vh, 236px); margin-top:0; display:flex; flex-direction:column; box-shadow:inset 3px 0 0 var(--live); transition:box-shadow .2s}
.now-card.perf.now-card--blanked{box-shadow:inset 3px 0 0 var(--warn)}
/* justify-content:flex-start, not center — the same overflow-clips-the-top
   flaw fixed on .preview-now below: this box didn't happen to overflow with
   the quotes tested live, but the flaw is latent here too, and a long verse
   or paragraph would trigger it the same way. */
.now-card.perf .now-card-body{flex:1; min-height:0; display:flex; flex-direction:column; justify-content:flex-start; padding:18px; overflow-y:auto}
.now-card.perf .now-text{line-height:1.4; transition:opacity .2s}
.now-card--blanked .now-text{opacity:0.55}
.now-card.flash{animation:nowFlash .5s ease-out}
@keyframes nowFlash{0%{box-shadow:inset 3px 0 0 var(--live), 0 0 0 3px rgba(139,111,209,0.35)}100%{box-shadow:inset 3px 0 0 var(--live), 0 0 0 0 rgba(139,111,209,0)}}
.now-card--blanked.flash{animation:nowFlashWarn .5s ease-out}
@keyframes nowFlashWarn{0%{box-shadow:inset 3px 0 0 var(--warn), 0 0 0 3px rgba(227,179,65,0.35)}100%{box-shadow:inset 3px 0 0 var(--warn), 0 0 0 0 rgba(227,179,65,0)}}

.next-card{margin:10px 18px 0; flex:0 1 auto; max-height:12vh; min-height:46px; overflow:hidden; display:flex; flex-direction:column; padding:10px 16px; border-radius:14px; border:1.5px dashed var(--border); background:rgba(255,255,255,0.02); opacity:0.72}
.next-card .next-label-lg{font-size:12px; font-weight:800; letter-spacing:0.07em; color:var(--text2); opacity:0.75; flex-shrink:0}
.next-card .next-text-lg{min-height:0; overflow:hidden; font-size:16px; line-height:1.4; color:var(--text2); margin-top:4px; white-space:pre-line}
/* Next cut short by its card: the last line fades out instead of being sliced through */
.next-card.next-cut .next-text-lg{-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 1.4em),transparent); mask-image:linear-gradient(to bottom,#000 calc(100% - 1.4em),transparent)}

.qstrip-row{display:flex; align-items:center; justify-content:space-between; padding:8px 18px 4px}
.qstrip-row .section-label{padding:0}
.qstrip-row .viewall{display:flex; align-items:center; gap:2px; background:none; border:none; color:var(--accent); font-size:12px; font-weight:700; padding:2px 0; min-height:44px}
.qstrip{display:flex; gap:8px; overflow-x:auto; padding:0 18px 4px; -webkit-overflow-scrolling:touch}
.qstrip-card{flex:0 0 134px; padding:11px 12px; border-radius:12px; background:var(--surface); border:1px solid var(--border); border-left:3px solid var(--border); text-align:left}
.qstrip-card[data-kind="song"]{border-left-color:var(--amber)}
.qstrip-card[data-kind="quote"]{border-left-color:var(--stone)}
.qstrip-card[data-kind="bible"]{border-left-color:var(--sage)}
.qstrip-kind{font-size:12px; font-weight:700; font-family:ui-monospace,monospace; color:var(--text2)}
.qstrip-title{font-size:12.5px; font-weight:700; color:var(--text); margin-top:4px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden}

.section-label{padding:18px 18px 8px; font-size:12px; font-weight:700; letter-spacing:0.06em; color:var(--text2)}
.qgroup-header{display:flex; align-items:baseline; gap:6px; padding:14px 18px 6px; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--text2)}
.qgroup-count{margin-left:auto; font-family:ui-monospace,monospace; font-weight:400; opacity:0.75}
.qlist{padding:0 18px; display:flex; flex-direction:column; gap:8px}
.qitem{padding:14px; border-radius:12px; background:var(--surface); border:1px solid var(--border); border-left:3px solid var(--border)}
.qitem[data-kind="song"]{border-left-color:var(--amber)}
.qitem[data-kind="quote"]{border-left-color:var(--stone)}
.qitem[data-kind="bible"]{border-left-color:var(--sage)}
.qkind{font-size:12px; font-weight:700; font-family:ui-monospace,monospace}
.qitem[data-kind="song"] .qkind{color:var(--amber)}
.qitem[data-kind="quote"] .qkind{color:var(--stone)}
.qitem[data-kind="bible"] .qkind{color:var(--sage)}
.qtitle{font-size:14.5px; font-weight:700; color:var(--text); margin-top:3px}
.qsub{font-size:12px; color:var(--text2); margin-top:2px}
/* Tablet-only (richPreview) — the item's own first line, so a real tablet's
   extra width goes toward reading the plan, not sitting empty. */
.qpreview{font-size:12.5px; color:var(--text2); margin-top:6px; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden}
.empty{text-align:center; color:var(--text2); padding:40px 24px; font-size:14px; line-height:1.5}
.retrybtn{min-height:44px; padding:0 18px; border-radius:10px; background:var(--surface); border:1px solid var(--border); color:var(--text); font-size:15px; font-weight:600}
.retrybtn:active{background:var(--surface2)}

/* Already shown this run — dimmed, not hidden, so a glance up the list still
   confirms "yes we already did that one" instead of it just vanishing. */
.qitem--played,.qstrip-card--played{opacity:0.5}
.qstrip-card--played .qstrip-kind{color:var(--live)}

/* Edit mode — Up/Down/Remove replace the normal tap-to-preview row. Native
   HTML5 drag-and-drop (the desktop's own reorder gesture) can't fire from a
   touchscreen at all, so this is a deliberately different, button-based
   interaction rather than an attempted port of the desktop's. */
.qitem--editable{display:flex; align-items:center; gap:10px; cursor:default}
.qitem--editable .qitem-body{flex:1; min-width:0}
.qitem-editbar{display:flex; flex-direction:column; gap:4px; flex-shrink:0}
.qitem-editbtn{width:34px; height:34px; display:flex; align-items:center; justify-content:center; border-radius:9px; background:var(--surface2); border:1px solid var(--border); color:var(--text)}
.qitem-editbtn:active{background:var(--surface)}
.qitem-editbtn:disabled{opacity:0.3}
.qitem-editbtn--danger{color:var(--warn); margin-left:16px}

/* "Reading ahead" / "Not in your queue" — a stronger flag than the routine
   blanked-badge tint, since these two mean something's genuinely worth a
   second look, not just an expected state. */
.now-flag{display:inline-flex; align-items:center; padding:2px 8px; border-radius:999px; background:var(--surface2); color:var(--text2); font-size:12px; font-weight:800; text-transform:uppercase; letter-spacing:0.04em}
.now-flag--warn{background:color-mix(in srgb, var(--warn) 25%, var(--bg)); color:var(--warn); border:1px solid color-mix(in srgb, var(--warn) 55%, transparent)}
.preview-now-flags{display:flex; gap:8px; margin-bottom:10px}

/* ── Item detail view — verse/slide-by-slide, tap any part to project ─
   Opened from a queue item (Songs, Bible, sermon quotes alike). This is
   what gives the song leader the freedom to jump to any verse next,
   not necessarily in order. */
.slide-list{display:flex; flex-direction:column; gap:10px}
.slide-row{display:block; width:100%; text-align:left; padding:14px 16px; border-radius:12px; background:var(--surface2); border:1px solid var(--border)}
.slide-row:active{background:var(--surface)}
.slide-row.live{border-color:var(--live); background:rgba(46,160,67,0.12)}
/* The verse the operator actually opened on — a lighter accent than "live",
 * same distinction the desktop app draws between .bible-verse--focus and
 * .bible-verse--on-screen. */
.slide-row.focus{border-color:var(--accent); background:rgba(139,111,209,0.14)}
.jumpchips{display:flex; flex-shrink:0; gap:6px; overflow-x:auto; margin-bottom:10px}
.jumpchips button{flex-shrink:0; padding:7px 13px; border-radius:999px; background:var(--surface2); border:1px solid var(--border); font-size:12px; font-weight:700; color:var(--text)}
.jumpchips button:active{background:var(--surface)}
.jumpchips button.is-focus{background:rgba(139,111,209,0.22); border-color:var(--accent); color:#fff}
.slide-label{font-size:12px; font-weight:800; letter-spacing:0.05em; color:var(--accent); margin-bottom:5px}
.slide-row.live .slide-label{color:var(--live)}
.live-tag{font-size:12px; font-weight:800; color:var(--live)}
.slide-text{font-size:16px; line-height:1.5; color:var(--text); white-space:pre-wrap}

/* ── Bottom tab bar (phone) ────────────────────────────────────────── */
.tabbar{
  flex-shrink:0; display:flex; border-top:1px solid var(--border); background:var(--surface);
  padding:8px 4px calc(8px + env(safe-area-inset-bottom,0px));
}
.tab{flex:1; display:flex; flex-direction:column; align-items:center; gap:3px; padding:6px 2px; border-radius:10px; color:var(--text2); font-size:12px; font-weight:700; background:none; border:none}
.tab.active{color:var(--accent); background:rgba(139,111,209,0.14)}
.tab[data-tab="sermons"].active{color:var(--stone); background:rgba(201,194,180,0.14)}
.tab[data-tab="bible"].active{color:var(--sage); background:rgba(131,192,142,0.14)}
.tab[data-tab="songs"].active{color:var(--amber); background:rgba(217,162,92,0.14)}

/* ── Search boxes ──────────────────────────────────────────────────── */
.searchbar{padding:14px 18px 0; display:flex; gap:8px}
.searchbox{flex:1; display:flex; align-items:center; gap:10px; padding:13px 14px; border-radius:13px; background:var(--surface); border:1px solid var(--border)}
.searchbox.bible{border-color:var(--sage)}
.searchbox svg{flex-shrink:0; color:var(--text2)}
.searchbox.bible svg{color:var(--sage)}
.searchbox input{flex:1; background:none; border:none; outline:none; color:var(--text); font-size:16px; min-width:0}
.searchbox:focus-within{border-color:var(--accent); box-shadow:0 0 0 2px var(--accent)}
.searchbox.bible:focus-within{border-color:var(--sage); box-shadow:0 0 0 2px var(--sage)}
.searchbox input::placeholder{color:var(--text3)}
.gobtn{width:58px; min-height:44px; border-radius:13px; background:var(--accent); border:none; color:var(--accent-ink); font-size:14px; font-weight:800; flex-shrink:0}
.gobtn:active{background:var(--accent-hover)}

.datebar{padding:8px 18px 0}
.date-input{width:100%; padding:11px 14px; border-radius:12px; background:var(--surface); border:1px solid var(--border); color:var(--text); font-size:13px; font-family:ui-monospace,monospace; outline:none}
.date-input:focus{border-color:var(--accent)}
.date-input::placeholder{color:var(--text3); font-family:inherit; font-size:12.5px}

.results{padding:14px 18px 0; display:flex; flex-direction:column; gap:8px}
.ritem{padding:14px; border-radius:13px; background:var(--surface); border:1px solid var(--border); text-align:left; width:100%}
.ritem:active{background:var(--surface2)}
.rtitle{font-size:15px; font-weight:700; color:var(--text)}
.rmeta{font-size:12px; font-family:ui-monospace,monospace; margin:3px 0 5px}
.rmeta.sermon{color:var(--stone)}
.rmeta.bible{color:var(--sage)}
.rsnippet{font-size:12.5px; color:var(--text2); line-height:1.4}

.browse-chip-row{display:flex; gap:8px; padding-bottom:14px}
.browse-chip{flex:1; display:flex; flex-direction:column; align-items:center; gap:6px; padding:12px 8px; border-radius:12px; background:var(--surface); border:1px solid var(--border); color:var(--stone)}
.browse-chip:active{background:var(--surface2)}
.browse-chip span{font-size:12px; font-weight:700; color:var(--text)}

/* ── Songs tab ─────────────────────────────────────────────────────── */
.recent-head{padding:20px 18px 0; display:flex; align-items:center; gap:7px}
.recent-head svg{color:var(--text2)}
.recent-head span{font-size:12px; font-weight:700; letter-spacing:0.06em; color:var(--text2)}
.recent-clear{margin-left:auto; background:none; border:none; color:var(--accent); font-size:12px; font-weight:700; padding:2px 2px; min-height:44px; min-width:44px}
/* A horizontal, single-row strip — not a vertical stack. Vertical cards here
   used to grow with the recent count (5 items ≈ 200px+) and, on a short
   landscape-phone viewport, that alone could eat the ENTIRE height budget
   left for songs-body, collapsing the actual A-Z list to 0px with nothing
   visibly wrong except "the song list is just gone". A one-row strip is
   bounded to a single chip's height no matter how many recents exist or how
   short the screen is. Matches the desktop's own recent-chip treatment
   (SongsPanel.css .songs-recent-chip) for the same feature. */
.recent-list{padding:8px 18px 0; display:flex; flex-direction:row; flex-shrink:0; gap:8px; overflow-x:auto; -webkit-overflow-scrolling:touch}
.recent-item{padding:9px 14px; border-radius:999px; background:var(--surface); border:1px solid var(--border); text-align:left; white-space:nowrap; flex-shrink:0; min-height:44px}
.recent-item:active{background:var(--surface2)}
.recent-item span{font-size:13px; font-weight:700; color:var(--text)}

/* The Recent shortlist + section label stay put; only the A-Z list scrolls
   internally, in the space actually left after them. The jump strip is a
   full-width horizontal row of real tap targets under the search box —
   not a sliver of 9px letters pinned to the screen edge, which was there
   but essentially undiscoverable and untappable one-handed. */
.songs-body{flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden}
/* 27 buttons (# + A-Z) never fit a phone-width screen, but overflow-x:auto
   on its own gives zero visual hint that L-Z etc. exist off to the right —
   nothing peeks in, no scrollbar on touch devices. A right-edge fade is the
   standard, cheap fix: it reads as "more here" without needing JS to track
   scroll position. */
.azstrip{display:flex; gap:4px; padding:2px 2px 10px; overflow-x:auto; flex-shrink:0;
  -webkit-mask-image:linear-gradient(to right, black calc(100% - 28px), transparent);
  mask-image:linear-gradient(to right, black calc(100% - 28px), transparent);}
.azstrip button{flex-shrink:0; width:44px; height:44px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:800; color:var(--text); background:var(--surface2); border:none}
.azstrip button:disabled{color:var(--text3); opacity:0.4}
.azstrip button.current{background:var(--accent); color:#fff}
.songlist{flex:1; min-height:0; display:flex; flex-direction:column; gap:1px; padding:0 2px; overflow-y:auto}
.song-letter{position:sticky; top:0; z-index:1; background:var(--bg); font-size:12px; font-weight:800; color:var(--accent); padding:10px 8px 3px}
/* flex-shrink:0: in the scrolling .songlist a long result list squeezed every row to 44px, and a lyric match then drew over the rows under it */
.song-row{flex-shrink:0; padding:11px 8px; border-radius:10px; font-size:14.5px; color:var(--text); text-align:left; width:100%; background:none; border:none; min-height:44px}
.song-row:active{background:var(--surface)}
.song-row mark{background:rgba(139,111,209,0.35); color:var(--text); font-weight:800; border-radius:2px}

/* ── Bible book / chapter grid ─────────────────────────────────────── */
.bible-groups{padding:16px 18px 0; flex:1; overflow-y:auto}
.testament-label{font-size:12px; font-weight:700; letter-spacing:0.06em; color:var(--text2); margin:0 0 8px}
.book-grid{display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:6px; margin-bottom:18px}
.book-chip{padding:11px 4px; text-align:center; border-radius:9px; background:var(--surface); border:1px solid var(--border); font-size:12px; font-weight:700; color:var(--text); min-height:44px}
.book-chip:active{background:var(--surface2); border-color:var(--sage)}

.chapter-header{padding:16px 18px 0; display:flex; align-items:center; gap:10px}
.backbtn{background:none; border:none; color:var(--text2); display:flex; align-items:center}
.chapter-title{font-size:16px; font-weight:800; color:var(--text)}
.chapter-grid{display:grid; grid-template-columns:repeat(6, minmax(0,1fr)); gap:6px; padding:14px 18px 0}
.chapter-chip{padding:12px 2px; text-align:center; border-radius:9px; background:var(--surface); border:1px solid var(--border); font-size:13px; font-weight:700; color:var(--text)}
.chapter-chip:active{background:rgba(131,192,142,0.14); border-color:var(--sage)}

.verse-list{padding:12px 18px 0; display:flex; flex-direction:column; gap:8px}

/* ── Search scope: default "Whole Bible", opt-in narrowing ───────────── */
.scope-row{display:flex; align-items:center; gap:8px; margin-top:10px; flex-wrap:wrap}
.scope-pill{padding:6px 12px; border-radius:999px; background:var(--surface); border:1px solid var(--border); color:var(--text2); font-size:12px; font-weight:700; min-height:44px}
.scope-pill.active{color:var(--sage); border-color:var(--sage); background:rgba(131,192,142,0.14); font-family:ui-monospace,monospace}
.scope-clear{padding:6px 9px; border-radius:999px; background:rgba(131,192,142,0.14); border:1px solid var(--sage); color:var(--sage); font-size:14px; line-height:1; font-weight:700}
.scope-translation{font-size:12px; color:var(--text3); margin-left:auto}
.scope-options{display:flex; flex-direction:column; gap:2px}
.scope-opt{padding:10px 12px; border-radius:10px; background:none; border:none; color:var(--text); font-size:14px; font-weight:600; text-align:left}
.scope-opt:active{background:var(--surface)}
.scope-opt.active{color:var(--sage)}
.verse-row{display:flex; gap:10px; padding:13px 14px; border-radius:12px; background:var(--surface); border:1px solid var(--border); text-align:left; width:100%}
.verse-row:active{background:var(--surface2)}
.verse-num{font-size:12px; font-weight:800; color:var(--sage); flex-shrink:0; padding-top:1px}
.verse-text{font-size:14.5px; line-height:1.45; color:var(--text2)}

/* ── Preview sheet (shared: sermons / bible / songs) ──────────────── */
.sheet-overlay{position:fixed; inset:0; background:rgba(0,0,0,0.55); display:none; align-items:flex-end; z-index:70; padding-left:env(safe-area-inset-left,0px); padding-right:env(safe-area-inset-right,0px)}
.sheet-overlay.active{display:flex}
.sheet{
  background:var(--surface); border-top:1px solid var(--border); border-radius:20px 20px 0 0;
  padding:10px 20px calc(26px + env(safe-area-inset-bottom,0px)); width:100%; max-height:78vh;
  overflow-y:auto; box-shadow:0 -12px 32px rgba(0,0,0,0.5);
  display:flex; flex-direction:column; gap:14px;
}
.sheet-overlay.detail-mode .sheet{max-height:92vh}
.sheet-grip{width:36px; height:4px; border-radius:2px; background:var(--border); margin:4px auto 0}
/* Tap-backdrop and swipe-the-grip both close a sheet already, but neither is
   a certain, visible affordance for someone moving fast without close
   attention to the screen — an explicit X is. Sits in the dimmed area above
   the sheet card (never inside it, so it never scrolls with the content) and
   is a sibling of .sheet, not part of any dynamically-rebuilt sheet body. */
.sheet-close{
  /* Measured every tab's own fixed header live rather than guess a third
   * time: Queue's header+My-list ends at 161px, Songs' at 178px, Bible's at
   * 217px, Sermons' (search + filter row) at 225px — the tallest. 236px
   * clears all four with room to spare, so this never lands on top of any
   * tab's own controls regardless of which one a sheet happens to open
   * from. Solid (not translucent) background on top of that so even where
   * it still passes over plain scrolling content below those headers, it's
   * a clean cover, not the ghosted-text look the original
   * rgba(255,255,255,0.12) gave the "Connected" label two fixes ago. */
  position:absolute; top:calc(236px + env(safe-area-inset-top,0px)); right:16px;
  width:34px; height:34px; border-radius:50%; display:flex; align-items:center; justify-content:center;
  background:var(--surface2); box-shadow:0 2px 10px rgba(0,0,0,0.45); border:1px solid var(--border); color:#fff; z-index:1;
}
.sheet-close:active{background:var(--border)}
.sheet-title{font-size:17px; font-weight:800; color:var(--text)}
.sheet-meta{font-size:12px; font-family:ui-monospace,monospace; margin-top:3px}
.sheet-meta.sermon{color:var(--stone)} .sheet-meta.bible{color:var(--sage)} .sheet-meta.song{color:var(--amber)}
.sheet-text{font-size:19px; line-height:1.6; color:var(--text)}
/* On phone, .sheet itself is the one scrolling container (title, the whole
 * slide list, and these actions all scroll together) — for anything longer
 * than a couple of slides (any real chapter, song, or multi-paragraph
 * quote) that pushed Add to Queue/Project below the fold, confirmed live:
 * had to scroll the entire slide list out of the way just to reach them.
 * Sticking this block to the bottom of the sheet's own scrollport fixes it
 * without changing anything about how the slide list itself scrolls — the
 * content scrolls underneath, the actions stay put. Tablet already avoids
 * this a different way (.preview-sheet-inline gives the slide list its own
 * bounded scroll area instead, see below), where position:sticky is inert
 * (no scrolling ancestor to stick within) — same markup, correct on both. */
.sheet-footer{
  position:sticky; bottom:0; margin-top:2px; padding-top:10px;
  background:var(--surface); display:flex; flex-direction:column; gap:10px;
}
.sheet-actions{display:flex; gap:10px}
.sheet-actions .btn-queue{flex:1; padding:16px; border-radius:14px; background:transparent; border:1.5px solid var(--border); color:var(--text2); font-size:14.5px; font-weight:700}
.sheet-actions .btn-project{flex:1.3; padding:16px; border-radius:14px; background:var(--accent); border:none; color:var(--accent-ink); font-size:15.5px; font-weight:800; box-shadow:0 6px 18px rgba(139,111,209,0.4)}
.sheet-hint{text-align:center; font-size:12px; color:var(--text2)}

/* ── Song key picker ──────────────────────────────────────────────── */
.key-edit-btn{align-self:flex-start; margin-top:6px; padding:5px 11px; border-radius:999px; background:var(--surface2); border:1px solid var(--border); color:var(--text2); font-size:12px; font-weight:700}
.key-picker-label{margin-top:14px; margin-bottom:8px; font-size:12px; font-weight:800; letter-spacing:.06em; color:var(--text2)}
.key-picker-label:first-child{margin-top:0}
.key-grid{display:grid; grid-template-columns:repeat(4,1fr); gap:8px}
.key-chip{padding:12px 0; border-radius:10px; background:var(--surface2); border:1px solid var(--border); color:var(--text); font-size:15px; font-weight:700; text-align:center}
.key-chip.active{background:rgba(139,111,209,0.22); border-color:var(--accent); color:#fff}
.key-clear{width:100%; margin-top:16px; padding:14px; border-radius:12px; background:transparent; border:1.5px dashed var(--border); color:var(--text2); font-size:14px; font-weight:700}

/* ── Save-queue sheet ──────────────────────────────────────────────── */
.name-input{padding:14px; border-radius:12px; background:var(--bg); border:1px solid var(--border); color:var(--text); font-size:16px; outline:none}
.name-input:focus{border-color:var(--accent)}
.saved-item{display:flex; align-items:center; justify-content:space-between; padding:13px 14px; border-radius:12px; background:var(--bg); border:1px solid var(--border); width:100%; text-align:left}
.saved-item:active{background:var(--surface2)}
.saved-name{font-size:14.5px; font-weight:700; color:var(--text)}
.saved-when{font-size:12px; color:var(--text2)}

/* ── Toast ─────────────────────────────────────────────────────────── */
.toast{position:fixed; top:calc(14px + env(safe-area-inset-top,0px)); left:50%; transform:translateX(-50%); background:var(--ok); color:var(--ok-ink); padding:9px 18px; border-radius:9px; font-size:13px; font-weight:700; z-index:90; display:none; width:max-content; max-width:calc(100vw - 32px); white-space:normal; overflow-wrap:anywhere; text-align:center}
.undo-bar{position:fixed; bottom:calc(16px + env(safe-area-inset-bottom,0px)); left:50%; transform:translateX(-50%); z-index:91; display:flex; align-items:center; gap:14px; width:max-content; max-width:calc(100vw - 32px); padding:8px 8px 8px 16px; border-radius:12px; background:var(--surface2); color:var(--text); border:1px solid var(--border); box-shadow:0 6px 24px rgba(0,0,0,.35); font-weight:600}
.undo-bar[hidden]{display:none}
.undo-bar span{overflow-wrap:anywhere}
.undo-bar button{min-height:44px; min-width:72px; border-radius:9px; border:1px solid var(--border); background:var(--accent); color:var(--accent-ink); font-weight:800}
.qitem.is-removing{opacity:.45; text-decoration:line-through}
.toast.error{background:var(--warn); color:var(--warn-ink)}

/* ── One-time "Add to Home Screen" sheet ──────────────────────────── */
.a2hs-overlay{position:fixed; inset:0; background:rgba(0,0,0,0.55); display:none; align-items:flex-end; z-index:80; padding-left:env(safe-area-inset-left,0px); padding-right:env(safe-area-inset-right,0px)}
.a2hs-overlay.active{display:flex}
.a2hs{background:var(--surface); border-top:1px solid var(--border); border-radius:20px 20px 0 0; padding:22px 22px calc(30px + env(safe-area-inset-bottom,0px)); width:100%; display:flex; flex-direction:column; gap:16px}
.a2hs h3{margin:0; font-size:17px; font-weight:800; color:var(--text)}
.a2hs p{margin:0; font-size:13px; color:var(--text2); line-height:1.5}
.a2hs-steps{display:flex; flex-direction:column; gap:12px}
.a2hs-step{display:flex; align-items:center; gap:12px}
.a2hs-num{flex-shrink:0; width:26px; height:26px; border-radius:8px; background:rgba(139,111,209,0.15); display:flex; align-items:center; justify-content:center; color:var(--accent); font-size:12px; font-weight:800}
.a2hs-step-text{display:flex; align-items:center; gap:6px; font-size:13.5px; color:var(--text)}
.a2hs .btn-primary,.role-banner-card .btn-primary{width:100%; padding:15px; border:none; border-radius:13px; background:var(--accent); color:var(--accent-ink); font-size:15px; font-weight:800}
.a2hs .btn-skip,.role-banner-card .btn-skip{display:block; margin:0 auto; background:none; border:none; color:var(--text3); font-size:12.5px; font-weight:600; padding:4px 12px; min-height:44px}
/* Deliberately NOT a full-screen modal like .a2hs-overlay (inset:0 + a
 * backdrop that captures every click) — this used to hide the entire app
 * behind it on a device's very first connection until the person noticed
 * and tapped "Skip for now": confirmed live, elementFromPoint() on the
 * Sermons tab returned the overlay, not the tab, while it was up. Docked to
 * the bottom at its own content height instead, so Queue/Sermons/Bible/
 * Songs stay fully visible and usable underneath the whole time — this is
 * a one-time nicety, never something that should be able to block the
 * actual job of building and running a service. */
/* bottom:70px, not 0 — confirmed live: the phone shell's own bottom tab bar
 * (.tabbar) sits at the true bottom edge, so a banner docked flush to 0
 * covers it exactly the same way the old full-screen modal did, just from
 * underneath instead of on top. 70px clears it with room to spare across
 * real devices' safe-area insets. The tablet override below (no bottom tab
 * bar there, but a persistent LEFT sidebar instead) goes back to bottom:0
 * and clears the sidebar horizontally with left instead. */
.role-banner{position:fixed; left:0; right:0; bottom:70px; z-index:60; display:none; justify-content:center; padding:0 12px}
.role-banner.active{display:flex}
.role-banner-card{width:100%; max-width:420px; background:var(--surface); border:1px solid var(--border); border-radius:18px; padding:20px; display:flex; flex-direction:column; gap:14px; box-shadow:0 10px 34px rgba(0,0,0,0.4)}
.role-banner-card h3{margin:0; font-size:17px; font-weight:800; color:var(--text)}
.role-banner-card p{margin:0; font-size:13px; color:var(--text2); line-height:1.5}
.role-grid{display:flex; flex-direction:column; gap:10px}
.role-chip{padding:15px; border-radius:13px; background:var(--surface2); border:1px solid var(--border); color:var(--text); font-size:15px; font-weight:700; text-align:left}
.role-chip:active{background:var(--bg)}
.role-chip--other{color:var(--text2); font-weight:600}
.role-chip--active{border-color:var(--accent); color:var(--accent); background:rgba(139,111,209,0.14)}

/* ── Tablet / landscape layout ─────────────────────────────────────────
 * 768px, not 860px: a QA pass found every standard iPad in PORTRAIT (iPad
 * Mini 768, iPad 810, iPad Air/Pro 11" 834) fell just under the old 860px
 * breakpoint and got the cramped phone layout with a huge dead column of
 * empty space, instead of the sidebar + list + preview layout this was
 * actually built for. 768 is also the conventional tablet breakpoint (same
 * one Bootstrap/Tailwind use) and comfortably above any real phone's width,
 * portrait or landscape. ──────────────────────────────────────────── */
@media (min-width: 768px){
  #phoneShell{display:none}
  #tabletShell{display:flex}

  .sidebar{
    width:96px; flex-shrink:0; background:var(--surface); border-right:1px solid var(--border);
    display:flex; flex-direction:column; align-items:center; padding:calc(22px + env(safe-area-inset-top,0px)) 0 22px;
  }
  .sidebar .brand{margin-bottom:26px}
  .sidebar-tab{display:flex; flex-direction:column; align-items:center; gap:4px; padding:10px 0; width:72px; border-radius:12px; color:var(--text2); margin-bottom:10px; background:none; border:none; font-size:12px; font-weight:700}
  .sidebar-tab.active{background:rgba(139,111,209,0.14); color:var(--accent)}
  .sidebar-tab[data-tab="sermons"].active{background:rgba(201,194,180,0.14); color:var(--stone)}
  .sidebar-tab[data-tab="bible"].active{background:rgba(131,192,142,0.14); color:var(--sage)}
  .sidebar-tab[data-tab="songs"].active{background:rgba(217,162,92,0.14); color:var(--amber)}
  .sidebar-spacer{flex:1}
  .sidebar .blank{width:84px; min-height:60px; padding:12px 0; border-radius:14px; background:rgba(227,179,65,0.12); border:1.5px solid rgba(227,179,65,0.4); color:var(--warn); font-size:13px; font-weight:800; margin-bottom:16px}
  .sidebar .blank.active{background:var(--warn); color:var(--warn-ink)}
  .sidebar .led{width:7px; height:7px; border-radius:50%; background:var(--live)}

  /* No bottom tab bar on tablet (the sidebar is the nav), so the phone
   * offset above isn't needed here — but the sidebar itself is a persistent
   * 96px-wide LEFT column, so left clears that instead of bottom clearing a
   * tab bar. */
  .role-banner{bottom:0; left:96px; padding:12px 22px calc(12px + env(safe-area-inset-bottom,0px))}

  .tablet-main{flex:1; display:flex; min-width:0}
  .list-pane{width:400px; flex-shrink:0; border-right:1px solid var(--border); display:flex; flex-direction:column; padding:26px 22px; overflow:hidden}
  .list-pane h2{margin:0 0 14px; font-size:18px; font-weight:800}
  .list-pane .transport-inline{display:flex; gap:20px; margin-bottom:18px}
  .list-pane .transport-inline button{flex:1; min-height:60px; padding:12px; border-radius:14px; display:flex; align-items:center; justify-content:center; gap:8px; background:var(--bg); border:1.5px solid var(--border); color:var(--text); font-size:14px; font-weight:800}
  .list-pane .transport-inline button:active{background:var(--surface2)}
  .list-pane .transport-inline .btn-next{background:var(--accent); border-color:var(--accent); color:var(--accent-ink)}
  .list-pane .transport-inline .btn-next:active{background:var(--accent-hover)}
  .list-pane .scroll{flex:1; padding-bottom:0; overflow-y:auto}
  .list-pane .songs-body{flex:1; min-height:0}
  .list-pane .searchbar,.list-pane .section-label,.list-pane .results,.list-pane .qlist,.list-pane .now-card,.list-pane .recent-head,.list-pane .recent-list,.list-pane .bible-groups,.list-pane .chapter-grid,.list-pane .verse-list,.list-pane .searchbox,.list-pane .datebar,.list-pane .livebar-slot,.list-pane .queue-header-row{padding-left:0 !important; padding-right:0 !important}
  /* .queue-header-row was missing from the reclaim-width list above, so on
   * tablet it was paying its own left/right padding on top of .list-pane's —
   * in the fixed 400px column that left too little room for "SERVICE QUEUE"
   * plus all 4 file-action buttons on one line, clipping Edit off the right
   * edge (list-pane has overflow:hidden). Wrapping is a belt-and-braces fix
   * on top of that: if the label + buttons still don't all fit on one line
   * at some width, the buttons drop to their own line instead of clipping. */
  .list-pane .queue-header-row{flex-wrap:wrap; row-gap:8px}
  .list-pane .queue-file-actions{flex-wrap:wrap}

  .preview-pane{flex:1; display:flex; flex-direction:column; padding:30px 34px; min-width:0}
  .preview-empty{flex:1; display:flex; align-items:center; justify-content:center; color:var(--text2); font-size:15px; text-align:center; padding:0 40px}
  /* Fixed, compact — see the matching comment on .now-card.perf: content is
     always one bounded slide now, not the old multi-paragraph blob this
     column-filling box used to be sized for. */
  /* align-items:flex-start, not center: fitLiveText() shrinks the font to
     try to fit this box, but on a short viewport (see the landscape-phone
     media query below) it still sometimes can't — confirmed live, centering
     an overflowing flex child clips the TOP of the text off-screen and
     starts the visible box mid-sentence, which is worse than just starting
     from the beginning and letting the tail scroll out of view instead. */
  .preview-now{height:42vh; display:flex; align-items:flex-start; padding:26px 28px; border-radius:18px; background:var(--surface); border:1px solid var(--border); box-shadow:inset 4px 0 0 var(--live); overflow-y:auto; transition:box-shadow .2s}
  .preview-now.now-card--blanked{box-shadow:inset 4px 0 0 var(--warn)}
  .preview-now .now-text{line-height:1.4}
  .preview-now.flash{animation:nowFlash .5s ease-out}
  .preview-now.now-card--blanked.flash{animation:nowFlashWarn .5s ease-out}
  .preview-next-box{margin-top:16px; padding:18px 22px; border-radius:16px; background:var(--surface2); border:1.5px dashed var(--border); opacity:0.78; display:flex; gap:12px; align-items:flex-start}
  .preview-next-box svg{flex-shrink:0; margin-top:3px}
  .preview-hint{margin-top:16px; color:var(--text2); font-size:14px; line-height:1.45}
  /* Previously unstyled — "NEXT" inherited plain body text size/weight, so it
     read as almost the same line as the next-content text below it. */
  .preview-next-box .next-label{font-size:12px; font-weight:800; letter-spacing:0.07em; color:var(--text2); opacity:0.75}
  .preview-next-box .next-text{white-space:pre-line; font-size:16px; line-height:1.45; color:var(--text2)}
  .preview-sheet-inline{flex:1; display:flex; flex-direction:column; min-height:0}
  .preview-sheet-inline .sheet-title{font-size:20px}
  .preview-sheet-inline .sheet-text{flex:1; padding:24px 26px; border-radius:16px; background:var(--surface); border:1px solid var(--border); font-size:18px; overflow-y:auto}
  /* Tablet already keeps actions visible a different way — the slide list
   * gets its own bounded scroll area (below) while title+footer stay fixed
   * in the flex column, so .sheet-footer's position:sticky is simply inert
   * here (no scrolling ancestor to stick within); this just undoes the
   * phone-only background/padding so it reads as a plain flex footer. */
  .preview-sheet-inline .sheet-footer{background:none; padding-top:0}
  .preview-sheet-inline .sheet-actions{margin-top:18px}
  .preview-sheet-inline .sheet-actions button,.preview-sheet-inline .sheet-footer .btn-draft{padding:18px; font-size:16px}
  .preview-sheet-inline .slide-list{flex:1; overflow-y:auto; padding-right:2px}
  .preview-sheet-inline .slide-row{padding:18px 20px}
  .preview-sheet-inline .slide-text{font-size:19px}
}

/* A landscape phone is wide enough to cross the 768px breakpoint above and
   gets the tablet sidebar layout — but it's still phone-short (~390-430px),
   not tablet-tall, so the tablet-sized transport strip alone was eating
   roughly a third of the screen before any results showed. Width already
   picked the right layout; this narrows it further to viewports that are
   ALSO short, which no real tablet in either orientation is (iPad landscape
   is 820px+ tall), so this never touches an actual tablet. */
/* A phone held sideways in the phone layout (an iPhone SE is 667x375): the top bar, the Prev/Next/Blank row, the search box and
   the tab bar left the Songs list about 15px. They give back height here, and the tab bar puts each icon beside its label. Sideways
   only: an iPhone SE held upright at 150% page zoom is also under 500px tall, and its four tabs do not fit side by side like this. */
@media (max-width: 767px) and (max-height: 500px) and (orientation: landscape){
  .topbar{padding-top:calc(6px + env(safe-area-inset-top,0px))}
  .transport{padding-top:6px; gap:12px}
  .transport button{min-height:44px; padding:6px 12px}
  .searchbar{padding-top:8px}
  .searchbox{padding:7px 14px}
  .section-label{padding:8px 18px 4px}
  .azstrip{padding-bottom:4px}
  .tabbar{padding:2px 4px calc(2px + env(safe-area-inset-bottom,0px))}
  .tab{flex-direction:row; justify-content:center; gap:6px; min-height:44px; padding:2px; font-size:12px}
  /* and the Songs tab scrolls as a whole page here instead of squeezing its list into what is left under the headers (the A-Z jump
     still lands on its letter) */
  .songs-body{flex:none; overflow:visible}
  .songlist{flex:none; overflow:visible}
}
@media (min-width: 768px) and (max-height: 500px){
  .list-pane{padding-top:14px; padding-bottom:14px}
  .list-pane h2{margin-bottom:8px}
  .list-pane .transport-inline{gap:10px; margin-bottom:8px}
  .list-pane .transport-inline button{min-height:44px; padding:6px 10px; font-size:13px; border-radius:10px}
  /* Same reasoning as the recent-list rewrite above: on this little height,
     every fixed-height header row the Songs tab stacks before its actual
     list (recent strip, section label, A-Z jump row) has to give back
     whatever it can, or the list itself is what silently pays for it. */
  .list-pane .recent-head{padding-top:8px}
  .list-pane .recent-list{padding-top:6px}
  .list-pane .section-label{padding:10px 0 6px}
  .list-pane .azstrip{padding-bottom:6px}
  /* The preview column's own vertical rhythm assumes tablet-height too — on a
     short landscape phone, more of what little height exists should go to
     the actual on-screen text, not the surrounding padding. */
  .preview-pane{padding:16px 20px}
  .preview-now{height:52vh; padding:16px 20px}
  .preview-next-box{margin-top:10px; padding:12px 16px}
}
`

export const MANIFEST_JSON = JSON.stringify(
  {
    name: 'BORN Remote',
    short_name: 'BORN',
    start_url: '/',
    display: 'standalone',
    background_color: '#0d1117',
    theme_color: '#0d1117',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
    ]
  },
  null,
  2
)

// A trivial service worker: no offline caching (the remote is useless without
// the LAN connection anyway), just enough registration for Chromium/Android
// to consider the page installable and offer the native "Install" prompt.
export const SW_JS = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
`

// Inline stroke icons — kept tiny and named so both shells can reuse them.
const ICON = {
  queue: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  sermons: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/></svg>',
  bible: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  songs: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  chevronLeft: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  chevronRight: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  folder: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>',
  save: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><rect x="4" y="13" width="16" height="8" rx="2"/></svg>',
  flame: '<svg class="dot" viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="none"><path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  chevronUp: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>',
  chevronDown: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
}

export function buildAppBody(): string {
  return `
<div id="app">
  <div id="phoneShell">
    <div class="topbar">
      <div class="brand">B${ICON.flame}RN</div>
      <div class="conn bad" id="conn-p"><span class="led"></span><span class="connLabel">Connecting…</span></div>
    </div>
    <div class="transport">
      <button id="prev-p" class="btn-prev"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg><span>Back</span></button>
      <button id="next-p" class="btn-next"><span>Next</span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>
      <button class="blank" id="blank-p">Hide screen</button>
    </div>
    <div class="scroll">
      <div class="view active" data-view="queue" id="view-queue"></div>
      <div class="view" data-view="sermons" id="view-sermons"></div>
      <div class="view" data-view="bible" id="view-bible"></div>
      <div class="view" data-view="songs" id="view-songs"></div>
    </div>
    <div class="tabbar">
      <button class="tab active" data-tab="queue">${ICON.queue}Queue</button>
      <button class="tab" data-tab="sermons">${ICON.sermons}Sermons</button>
      <button class="tab" data-tab="bible">${ICON.bible}Bible</button>
      <button class="tab" data-tab="songs">${ICON.songs}Songs</button>
    </div>
  </div>

  <div id="tabletShell">
    <div class="sidebar">
      <div class="brand">B${ICON.flame}RN</div>
      <button class="sidebar-tab active" data-tab="queue">${ICON.queue}Queue</button>
      <button class="sidebar-tab" data-tab="sermons">${ICON.sermons}Sermons</button>
      <button class="sidebar-tab" data-tab="bible">${ICON.bible}Bible</button>
      <button class="sidebar-tab" data-tab="songs">${ICON.songs}Songs</button>
      <div class="sidebar-spacer"></div>
      <button class="blank" id="blank-t">Hide screen</button>
      <div class="led" id="conn-t" title="Connecting…"></div>
    </div>
    <div class="tablet-main">
      <div class="list-pane" id="tabletList"></div>
      <div class="preview-pane" id="tabletPreview"></div>
    </div>
  </div>

  <div class="sheet-overlay" id="sheetOverlay"><button class="sheet-close" onclick="closeSheet()" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="sheet" id="sheetBody"></div></div>
  <div class="a2hs-overlay" id="a2hsOverlay">
    <div class="a2hs">
      <h3>Add this to your Home Screen</h3>
      <p>So it's a single tap next time — no browser, no address, no waiting.</p>
      <div class="a2hs-steps" id="a2hsSteps"></div>
      <button class="btn-primary" id="a2hsPrimary">Got it</button>
      <button class="btn-skip" id="a2hsSkip">Skip for now</button>
    </div>
  </div>
  <div class="role-banner" id="roleOverlay">
    <div class="role-banner-card">
      <h3>Who's this?</h3>
      <p>So the operator can tell whose items are whose in the queue — no account needed. "Operator" runs the whole live service from this device.</p>
      <div class="role-grid" id="roleGrid"></div>
      <input class="name-input" id="roleCustomInput" placeholder="Or type your own name…" autocomplete="off" style="display:none"/>
      <button class="btn-primary" id="roleSaveBtn" style="display:none">Save</button>
      <button class="btn-skip" id="roleSkipBtn">Skip for now</button>
    </div>
  </div>
  <div class="toast" id="toast"></div>
  <div class="undo-bar" id="undoBar" role="status" aria-live="polite" hidden><span id="undoText"></span><button type="button" id="undoBtn" onclick="undoRemove()">Undo</button></div>
</div>
`
}

export { ICON }

export const APP_JS = `
'use strict';
var state = {
  tab: 'queue',
  qs: { queue: [], activeIndex: null, activeSlide: 0, blanked: false, onScreen: null },
  sermonQuery: '', sermonDate: '', sermonResults: [],
  bibleQuery: '', bibleView: 'grid', bibleBooks: [], bibleBook: null, bibleChapterNum: null, bibleChapter: null, bibleResults: null, bibleScope: { type: 'all' },
  songsQuery: '', songsAll: [], songsRecent: [], songsResults: null,
  selected: null,
  detailIndex: null,
  savedList: null,
  // Native HTML5 drag-and-drop (the desktop's own reorder gesture) is a
  // mouse-only browser API — it cannot fire from a touchscreen at all, so
  // the remote needs its own interaction rather than a port of the
  // desktop's. Explicit Edit mode + Up/Down/Remove buttons per row is
  // slower than a drag, but it's unambiguous and never misfires under
  // thumb pressure, which matters more here than speed.
  queueEditMode: false,
  // This phone's own prepared list — built up privately here (no network
  // call per tap) and sent to the operator in one batch when the
  // contributor is ready. Restored from localStorage so a reload mid-prep
  // doesn't lose it.
  draft: loadDraft()
};

/* ── Contributor identity + prepared-list draft ───────────────────────
   No accounts: a phone picks its own display label once (Song Leader,
   Preacher, or anything typed), stored in this phone's own localStorage —
   the same per-device-only storage pattern already used for the A2HS
   dismissal flag and recent searches elsewhere in this file. The label can
   change any time (a phone changing hands); the id never does, since a
   mid-service re-send needs to reliably mean "replace THIS device's
   earlier batch," not "replace whoever currently has this label." */
function ensureDeviceId(){
  try {
    var id = localStorage.getItem('born-remote-device-id');
    if(!id){
      id = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      localStorage.setItem('born-remote-device-id', id);
    }
    return id;
  } catch(e){ return 'dev-temp'; }
}
function getContributorLabel(){
  try { return localStorage.getItem('born-remote-contributor-label') || ''; } catch(e){ return ''; }
}
function setContributorLabel(label){
  try { localStorage.setItem('born-remote-contributor-label', label); } catch(e){}
}
function getContributor(){
  var label = getContributorLabel();
  if(!label) return null;
  return { deviceId: ensureDeviceId(), label: label };
}
function loadDraft(){
  try { return JSON.parse(localStorage.getItem('born-remote-draft') || '[]'); } catch(e){ return []; }
}
function saveDraft(items){
  try { localStorage.setItem('born-remote-draft', JSON.stringify(items)); } catch(e){}
}

/* First-connect "Who's this?" prompt — same bottom-sheet-once pattern as
   the Add-to-Home-Screen overlay below (shown once, "Skip for now"
   persists so it never nags). "Operator" is a reserved label, not just a
   free-typed name: getContributorLabel() === 'Operator' is what unlocks
   the grouped queue view in restOfQueueHtml() above, since that's the one
   role actually running the live service from this device. Project,
   Next/Prev and Blank were never gated behind any role — every phone can
   already do all of that — so picking a role here only adds the grouped
   view, it never takes anything away from Song Leader/Preacher. */
var ROLE_OPTIONS = ['Song Leader', 'Preacher', 'Operator'];
function initRoleOverlay(){
  if(getContributorLabel()) return;
  var skipped = false;
  try { skipped = localStorage.getItem('born-remote-role-dismissed') === '1'; } catch(e){}
  if(skipped) return;
  var grid = $('roleGrid');
  if(grid){
    var html = '';
    for(var i=0;i<ROLE_OPTIONS.length;i++){
      html += '<button class="role-chip" onclick="chooseRole(\\'' + ROLE_OPTIONS[i] + '\\')">' + esc(ROLE_OPTIONS[i]) + '</button>';
    }
    html += '<button class="role-chip role-chip--other" onclick="showCustomRoleInput()">Other…</button>';
    grid.innerHTML = html;
  }
  var overlay = $('roleOverlay');
  if(overlay) overlay.classList.add('active');
  on($('roleSkipBtn'), 'click', function(){
    try { localStorage.setItem('born-remote-role-dismissed', '1'); } catch(e){}
    if(overlay) overlay.classList.remove('active');
    roleOverlayClosed();
  });
  on($('roleSaveBtn'), 'click', function(){
    var v = ($('roleCustomInput') || {}).value || '';
    v = v.trim();
    if(!v) return;
    chooseRole(v);
  });
}
function chooseRole(label){
  setContributorLabel(label);
  // Edit mode (reorder/remove on the shared queue) is Operator-only — a
  // phone that was Operator, got left mid-edit, then switched to Song
  // Leader/Preacher would otherwise be stuck showing editable rows with no
  // way to reach the toggle that turns it off (that control just disappeared
  // from its header).
  if(label !== 'Operator') state.queueEditMode = false;
  var overlay = $('roleOverlay');
  if(overlay) overlay.classList.remove('active');
  roleOverlayClosed();
  toast('Contributing as ' + label);
  refreshQueueHeader();
  renderCurrentTab();
}
function showCustomRoleInput(){
  var input = $('roleCustomInput');
  var btn = $('roleSaveBtn');
  if(input) input.style.display = 'block';
  if(btn) btn.style.display = 'block';
  if(input) input.focus();
}

function esc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
// "63-0324E · ¶233"; a Church Age Book chapter (no date code, an internal row token) reads "Book"
function qmeta(q){ var c = String(q.dateCode || '').trim(), r = String(q.paragraphRef || '').trim(); var p = r && r.charAt(0) !== '§' && /[0-9]/.test(r) ? '¶' + r : ''; return c ? (p ? c + ' · ' + p : c) : (p || 'Book'); }
function $(id){ return document.getElementById(id); }
function on(el, ev, fn){ if(el) el.addEventListener(ev, fn); }
function kindClass(k){ return k === 'bible' ? 'bible' : k === 'song' ? 'song' : 'sermon'; }

/* Shrinks container's own font-size (its single child inherits it) until
   that child's scrollHeight fits within container's clientHeight, starting
   from basePx and never going below minPx — same idea as the desktop app's
   confidence-monitor auto-fit, ported here so the remote's "on screen now"
   preview doesn't rely on a fixed size + scroll for anything longer than a
   short line. */
function fitLiveText(container, basePx, minPx){
  if(!container) return;
  // The phone card wraps .now-text alongside a status/reference row
  // (.now-head) that isn't part of the text being measured — firstElementChild
  // picked that up instead on phone, so the shrink check compared the wrong
  // element's height and the loop always exited on its first look. Target
  // .now-text by class so both the phone (two children) and tablet (one
  // child) layouts measure the actual text being sized.
  var inner = container.querySelector('.now-text') || container.firstElementChild;
  if(!inner) return;
  var size = basePx;
  container.style.fontSize = size + 'px';
  var guard = 0;
  // Measure the CONTAINER's full scrollHeight, not just inner's — on phone
  // that container also holds the status/reference row (.now-head) above the
  // text, at its own fixed size. Checking inner alone let text grow until it
  // fit the box on its own, ignoring the header sharing that same space, so
  // the two together overflowed: with justify-content:center this clipped
  // evenly off both ends, hiding the header and cutting the last line.
  while(container.scrollHeight > container.clientHeight + 1 && size > minPx && guard < 120){
    size = Math.max(minPx, size - basePx * 0.04);
    container.style.fontSize = size + 'px';
    guard++;
  }
}

/* A short, distinct buzz per action — confirms the tap landed before the
   next /state poll (up to 1s away) can confirm it visually. try/catch and
   the method check both matter: iOS Safari has no navigator.vibrate at all,
   and this must stay silent there, never throw. */
var HAPTIC_MS = { prev: 12, next: 12, blank: 22, unblank: 22 };
function haptic(action){
  try{
    if(navigator.vibrate) navigator.vibrate(HAPTIC_MS[action] || 12);
  }catch(e){}
}
/* Every call here used to be a bare, un-caught fetch() — Next, Prev, Blank,
 * Project, Save, everything. A dropped WiFi connection or the desktop briefly
 * unreachable meant the tap vanished with no toast, no retry, nothing: the
 * operator had no way to tell a lost tap from one that just hadn't shown up
 * on screen yet, and tapping again risked double-firing once the connection
 * came back. Centralizing the error handling here (rather than fixing each
 * of the ~20 call sites separately) means every command fails *visibly* —
 * an amber toast plus flipping the header dot to "Reconnecting…" immediately,
 * not after waiting up to 1s for the next /state poll to notice — and still
 * rejects, so a caller's own .then() (e.g. the "Added to queue" toast)
 * correctly never fires for a command that didn't actually reach BORN. */
/* While the page knows BORN cannot be reached, a tap that changes the screens is not sent at all: the phone would hold it and it would land later, all at
   once. Hide screen always tries. A tap gives up after 4 s, and a refusal (BORN answered "no") is said as that, not as "Couldn't reach". */
var OFFLINE_TRIES = { 'blank': 1 };
/* Each tap carries an id of its own; a Next or Back also carries the place on screen this phone shows (state.qs.pos), so BORN acts on it
   only from there and a tap never moves the screen more than one page from what the person saw. When the answer is late or lost, the
   page asks BORN whether it acted on the tap (/state lists the latest ones) before it says the tap did not get through. Save is left
   out of that: its answer carries the result. */
var tapSeq = 0;
var MOVES = { 'next': 1, 'prev': 1 };
function cmd(action, extra){
  if(state.connOk === false && !OFFLINE_TRIES[action]){
    toast("Not connected to BORN, so that was not sent. Try again when it says Connected.", true);
    return Promise.reject(new Error('offline'));
  }
  haptic(action);
  var tapId = ensureDeviceId() + '.' + Date.now().toString(36) + '.' + (++tapSeq);
  var body = Object.assign({ action: action, tap: tapId }, MOVES[action] && state.qs && state.qs.pos ? { at: state.qs.pos } : null, extra || {});
  var ctl = typeof AbortController === 'function' ? new AbortController() : null;
  var t = ctl ? setTimeout(function(){ ctl.abort(); }, 4000) : null;
  return fetch('/command', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
    .then(function(r){
      if(t) clearTimeout(t);
      setConn(true);
      // the screen had already moved on from what this phone showed: nothing was done; show where it really is
      if(r.status === 409 && MOVES[action]) return poll().then(function(){ return r; });
      // a step to the next or previous page: read the new place soon, so the next tap starts from it
      if(r.ok && MOVES[action]) setTimeout(poll, 150);
      if(!r.ok){
        toast(r.status === 413 ? "That was too large to send at once. Send it in smaller parts." : "BORN did not accept that. Try again.", true);
        var refused = new Error('command refused: ' + r.status); refused.refused = true;
        throw refused;
      }
      return r;
    }, function(e){
      if(t) clearTimeout(t);
      function lost(){ toast("Couldn't reach BORN — check the connection and try again", true); throw e; }
      if(action === 'save-queue'){ setConn(false); return lost(); }
      // the answer may only have been late or lost: ask BORN what it did (poll() also shows what is live) before saying it failed
      return poll(2500).then(function(){
        if(state.connOk && state.qs && state.qs.taps && state.qs.taps.indexOf(tapId) !== -1) return new Response(null, { status: 204 });
        return lost();
      });
    });
}
/** A read with a time limit, for the polls and lists that say their own failure. */
function getJSONT(url, ms){
  var ctl = typeof AbortController === 'function' ? new AbortController() : null;
  var t = ctl ? setTimeout(function(){ ctl.abort(); }, ms) : null;
  return fetch(url, { signal: ctl ? ctl.signal : undefined }).then(function(r){
    if(t) clearTimeout(t);
    if(!r.ok) throw new Error('status ' + r.status);
    return r.json();
  }, function(e){ if(t) clearTimeout(t); throw e; });
}
/* A one-shot read for a sheet or a tap (On This Day, Series, a sermon's paragraphs, a chapter, a song …). It gives up after 12 s; when it fails a sheet
   still saying "Loading…" says it could not load, instead of "Loading…" for ever. It still rejects, so a caller's own message runs too. */
/* A sheet whose list could not be read says so with Try again, which opens it again. */
var sheetRetry = null;
function sheetLoadFailed(id, retry){
  var el = $(id);
  if(!el) return;
  sheetRetry = retry;
  el.outerHTML = '<div id="' + id + '" class="empty">Couldn’t load this from BORN.<div style="margin-top:12px"><button class="retrybtn" onclick="retrySheet()">Try again</button></div></div>';
}
function retrySheet(){ var r = sheetRetry; sheetRetry = null; if(r) r(); }
function getJSON(url){
  return getJSONT(url, 12000).catch(function(e){
    var body = $('sheetBody');
    if(body) Array.prototype.forEach.call(body.querySelectorAll('.empty, #savedListBody'), function(el){ if(/^Loading/.test(el.textContent)) el.textContent = "Couldn't load this from BORN. Close it and try again."; });
    throw e;
  });
}

function toast(msg, isError){
  var t = $('toast');
  t.textContent = msg;
  t.classList.toggle('error', !!isError);
  t.style.display = 'block';
  clearTimeout(toast._t);
  // Longer for an error — it's something the operator needs to actually act
  // on (retry the tap), not just a passing confirmation.
  toast._t = setTimeout(function(){ t.style.display = 'none'; }, isError ? 3000 : 1700);
}

/* ── Tab switching ─────────────────────────────────────────────────── */
/** #tabletList's own innerHTML is fully rebuilt on every render (each tab's
 *  renderXTab() writes a brand-new scroll container), which silently drops
 *  scroll position on every switch away and back — unlike the phone body,
 *  which keeps the same element and so keeps its scrollTop for free.
 *
 *  The element holding that scroll position is destroyed the moment you
 *  LEAVE a tab (the next renderXTab() call replaces #tabletList's whole
 *  innerHTML), not when you return to it — so it has to be saved at the
 *  point of leaving, keyed by tab, and restored after that tab's own
 *  render rebuilds its scroll container fresh. */
var tabletScrollSave = {};
function tabletScrollEl(){
  var list = $('tabletList');
  return list ? list.querySelector('.scroll, .songlist') : null;
}
function saveTabletScroll(tab){
  var el = tabletScrollEl();
  if(el) tabletScrollSave[tab] = el.scrollTop;
}
function restoreTabletScroll(tab){
  var el = tabletScrollEl();
  if(el && tabletScrollSave[tab] != null) el.scrollTop = tabletScrollSave[tab];
}
function setTab(tab){
  saveTabletScroll(state.tab);
  state.tab = tab;
  if(tab !== 'queue') state.detailIndex = null;
  refreshLibraryFor(tab);
  document.querySelectorAll('.tab').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
  document.querySelectorAll('.sidebar-tab').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
  document.querySelectorAll('.view').forEach(function(v){ v.classList.toggle('active', v.getAttribute('data-view') === tab); });
  renderCurrentTab();
}
/* Keyboard fallback: 100dvh on #app (see the CSS above) already resizes the
   layout correctly on iOS Safari 15.4+ / modern Chrome when the keyboard
   opens, which covers the normal case. This is the belt-and-suspenders for
   anything that resizes late or not at all: whenever a text field gains
   focus, and again on the real "keyboard just opened" signal where
   visualViewport is supported, make sure that field is actually still
   visible rather than trusting the layout resize alone. */
function scrollFocusedIntoView(){
  var el = document.activeElement;
  if(!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
document.addEventListener('focusin', function(e){
  var el = e.target;
  if(!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
  setTimeout(scrollFocusedIntoView, 300);
});
if(window.visualViewport){
  window.visualViewport.addEventListener('resize', function(){ setTimeout(scrollFocusedIntoView, 50); });
}

document.addEventListener('DOMContentLoaded', function(){
  document.querySelectorAll('.tab, .sidebar-tab').forEach(function(b){
    on(b, 'click', function(){ setTab(b.getAttribute('data-tab')); });
  });
  on($('prev-p'), 'click', function(){ cmd('prev'); });
  on($('next-p'), 'click', function(){ cmd('next'); });
  on($('blank-p'), 'click', toggleBlank);
  on($('blank-t'), 'click', toggleBlank);
  on($('sheetOverlay'), 'click', function(e){ if(e.target === $('sheetOverlay')) closeSheet(); });
  initRoleOverlay();
  initA2HS();
  loadBibleBooks();
  loadSongs();
  renderCurrentTab();
  poll();
  setInterval(poll, 1000);
  // Mobile browsers throttle (or fully suspend) setInterval while a tab is
  // backgrounded — a phone locked or switched away from mid-service and
  // brought back shows whatever was on screen when it was backgrounded,
  // stale, until the next throttled tick eventually fires. Poll immediately
  // the moment the tab is visible again instead of waiting for that.
  document.addEventListener('visibilitychange', function(){
    if(!document.hidden) poll();
  });
});
function toggleBlank(){ cmd(state.qs.blanked ? 'unblank' : 'blank'); }

function renderCurrentTab(){
  if(state.tab === 'queue') renderQueueTab();
  else if(state.tab === 'sermons') renderSermonsTab();
  else if(state.tab === 'bible') renderBibleTab();
  else if(state.tab === 'songs') renderSongsTab();
}

/* ── Polling: queue / on-screen / blank state ─────────────────────── */
/* undefined (not '') on purpose — the very first poll always has "no prior
   state to compare against", and must never flash. */
var lastNowSig;
function nowSignature(qs){
  if(!qs || !qs.onScreen) return '';
  return (qs.blanked ? 'B' : 'L') + '|' + (qs.onScreen.reference || '') + '|' + qs.onScreen.text;
}
function poll(ms){
  // Returns the fetch promise so a just-fired project/queue command can wait
  // for one fresh /state before switching the view to it — otherwise the
  // Queue tab renders with whatever state.qs was BEFORE this action, up to
  // 1s stale, showing "Nothing on screen yet" right after the operator just
  // projected something.
  return getJSONT('/state', ms || 4000).then(function(s){
    var sig = nowSignature(s);
    // A brief pulse on the "on screen now" card whenever what's live actually
    // changes (new slide, or blanked/restored) — a second, glanceable signal
    // beyond the dot+label text, for an operator watching from across the
    // room. Only ever true when a *previous* poll already ran; the first
    // paint after a page load or tab switch is not a change.
    state.nowJustChanged = (lastNowSig !== undefined && sig !== lastNowSig);
    lastNowSig = sig;
    state.qs = s;
    setConn(true);
    followDetailItem();
    if(state.tab === 'queue') renderQueueTab();
    updateBlankButtons();
    updateLiveBars();
    refreshOpenDetailSheet();
    renderTabletPreview();
  }).catch(function(){ setConn(false); });
}

/* A "project" command's HTTP response only means the desktop received it —
 * the actual on-screen update still has to cross an IPC hop into the
 * desktop's own React state (and, if the projection window was closed, wait
 * for a whole new window to open) before this remote's next /state fetch can
 * see it. One immediate poll often loses that race and switches to the Queue
 * tab showing a stale "Nothing on screen yet." Poll a few times, short delay
 * between each, and stop as soon as the state we're after actually shows up
 * — falls back to just moving on after the last attempt either way, since a
 * bounded wait beats blocking indefinitely on an edge case. */
function pollUntilOnScreen(done){
  var attempts = 0;
  function attempt(){
    attempts++;
    poll().then(function(){
      if(state.qs && state.qs.onScreen) { done(); return; }
      if(attempts >= 6) { done(); return; }
      setTimeout(attempt, 200);
    });
  }
  attempt();
}
function setConn(ok){
  state.connOk = !!ok;
  var p = $('conn-p'); var t = $('conn-t');
  if(p){ p.className = 'conn ' + (ok ? 'ok' : 'bad'); p.querySelector('.connLabel').textContent = ok ? 'Connected' : 'Reconnecting…'; }
  if(t){ t.style.background = ok ? 'var(--live)' : 'var(--text3)'; t.title = ok ? 'Connected' : 'Reconnecting…'; }
}
function updateBlankButtons(){
  ['blank-p','blank-t'].forEach(function(id){
    var b = $(id); if(!b) return;
    b.textContent = state.qs.blanked ? 'Show screen' : 'Hide screen';
    b.classList.toggle('active', !!state.qs.blanked);
  });
}
function updateLiveBars(){
  ['livebar-sermons','livebar-sermonsT','livebar-bible','livebar-bibleT','livebar-songs','livebar-songsT'].forEach(function(id){
    var el = $(id);
    if(el) el.innerHTML = liveBarHtml();
  });
}
function refreshOpenDetailSheet(){
  var overlay = $('sheetOverlay');
  if(overlay && overlay.classList.contains('active') && overlay.classList.contains('detail-mode') && state.detailIndex != null){
    // Same poll-vs-scroll problem as renderQueueTab() above: this sheet is
    // refreshed every second while it's open (so its own "ON SCREEN"/played
    // state stays live), which used to blow away and recreate #sheetBody on
    // every tick — scrolling through a long song or quote here would get
    // silently undone within about a second. viewKey keyed to the item's
    // index, not just a constant, so tapping a *different* queue item while
    // one sheet is already open still starts that new one at the top.
    setHtmlPreservingScroll($('sheetBody'), '<div class="sheet-grip"></div>' + queueDetailInnerHtml(state.detailIndex), 'detail-' + state.detailIndex, null);
  }
}
/* Same phrase the desktop app's own confidence monitor already uses for this
   exact state ("Hidden from screen") — one vocabulary for "blanked but still
   loaded" everywhere in BORN, not a different word on each surface. Dot
   color, label text, and a shared modifier class (for dimming the content
   and an edge color, both driven by CSS) all come from this one place so the
   three places "on screen" is shown can never drift out of sync with each
   other. */
function nowStatusHtml(blanked){
  return blanked
    ? '<span class="now-dot now-dot--blanked"></span><span class="now-label now-label--blanked">HIDDEN FROM SCREEN</span>'
    : '<span class="now-dot"></span><span class="now-label">ON SCREEN</span>';
}
function liveBarHtml(){
  var on = state.qs.onScreen;
  if(!on) return '';
  var blanked = !!state.qs.blanked;
  return '<button class="livebar' + (blanked ? ' livebar--blanked' : '') + '" onclick="setTab(\\'queue\\')">'
    + '<span class="livebar-dot' + (blanked ? ' livebar-dot--blanked' : '') + '"></span>'
    + '<div class="livebar-body">'
    + '<div class="livebar-ref">' + (blanked ? 'HIDDEN FROM SCREEN' : (on.reference ? esc(on.reference) : 'ON SCREEN')) + '</div>'
    + '<div class="livebar-text">' + esc(on.text) + '</div>'
    + '</div>'
    + ICON_CHEVRON_RIGHT
    + '</button>';
}
/* One builder for all four tablet list panes (Queue/Sermons/Bible/Songs) —
   was four copies of the same markup that had already drifted once (this
   pass changes size and Next/Prev styling; without a shared source that's
   four edits to keep in sync instead of one). */
function transportInlineHtml(){
  return '<div class="transport-inline">'
    + '<button class="btn-prev" onclick="cmd(\\'prev\\')"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg><span>Back</span></button>'
    + '<button class="btn-next" onclick="cmd(\\'next\\')"><span>Next</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>'
    + '</div>';
}

/* ── Queue tab ─────────────────────────────────────────────────────── */
/** New/Open/Save/Edit all act on the ENTIRE shared queue regardless of who
 *  added what — clearing it, replacing it, reordering or deleting anyone's
 *  items. That's operator-level power a Song Leader or Preacher has no real
 *  reason to reach for from their own phone; their job is narrower (add
 *  their own stuff, watch what's live, send their prepared list). Confirmed
 *  live this was also the direct cause of a real width bug: "SERVICE QUEUE"
 *  plus 4 buttons doesn't fit a 390px phone without wrapping. Gating these
 *  to Operator only fixes both at once — everyone else's header shrinks to
 *  just the label, and Operator's own row only ever has to fit 3 controls
 *  instead of 4 (New+Open folded into one "File" menu below). */
function queueHeaderHtml(){
  var editing = state.queueEditMode;
  var draftCount = (state.draft || []).length;
  var isOperator = getContributorLabel() === 'Operator';
  var actions = '';
  if(isOperator){
    actions = (editing ? '' :
        '<button class="filebtn" title="New, or open a saved service" onclick="openFileMenuSheet()">' + ICON_FOLDER + ' File ' + ICON_CHEVRON_DOWN + '</button>'
      + '<button class="filebtn" title="Save this service" onclick="saveQueueSheet()">' + ICON_SAVE + ' Save</button>')
      + '<button class="filebtn' + (editing ? ' filebtn--active' : '') + '" title="Reorder or remove queue items" onclick="toggleQueueEdit()">'
      + (editing ? ICON_CHECK + ' Done' : ICON_PENCIL + ' Edit') + '</button>';
  }
  return '<div class="queue-header-row">'
    + '<h2 class="qh-label">SERVICE QUEUE</h2>'
    + (actions ? '<div class="queue-file-actions">' + actions + '</div>' : '')
    + '</div>'
    + '<button class="draft-pill" onclick="openDraftSheet()">' + ICON_PLUS + ' My list'
    + (draftCount > 0 ? ' <span class="draft-pill-count">' + draftCount + '</span>' : '') + '</button>';
}
/** New + Open folded into one menu (Import stays reachable via Open's own
 *  "+" per row, already built) — one tap more to reach either, but one
 *  fewer button competing for width on every load, which is the trade
 *  worth making on a 390px screen for two actions that are each already a
 *  multi-step flow (a confirm, or a whole picker sheet) rather than a single
 *  committed action like Save. */
function openFileMenuSheet(){
  openGenericSheet('File', ''
    + '<button class="role-chip" onclick="newService()">' + ICON_PLUS + ' New service</button>'
    + '<button class="role-chip" onclick="openSavedSheet()">' + ICON_FOLDER + ' Open a saved service</button>'
  );
}
/** The perf-mode phone view only rebuilds this header once per tab switch
 *  (see renderQueueTab's viewKey guard) — draft mutations happen from a
 *  sheet on top of it, not from the poll loop, so they need their own
 *  explicit refresh of just this slot rather than waiting for the next
 *  full rebuild. */
function refreshQueueHeader(){
  var slot = $('queueHeaderSlot');
  if(slot) slot.innerHTML = queueHeaderHtml();
}
function toggleQueueEdit(){
  state.queueEditMode = !state.queueEditMode;
  renderQueueTab();
}
/** Native HTML5 drag-and-drop (the desktop's own reorder gesture) is a
 *  mouse-only browser API — it cannot fire from a touchscreen at all, so
 *  Edit mode's Up/Down buttons are the remote's own interaction, not a port
 *  of the desktop's. Sends the same {action:'reorder', index, to} the
 *  desktop's drag-drop ends up calling on the app side. */
function moveQueueItemRemote(i, dir){
  var to = i + dir;
  var q = state.qs.queue || [];
  if(to < 0 || to >= q.length) return;
  cmd('reorder', { id: q[i].id, toId: q[to].id });
}
/* Remove from the phone has an Undo: the row is marked and the removal is sent after 5 s unless Undo is pressed. A second Remove sends the first at once.
   Remove also sits apart from Move down, so a thumb aiming for one does not hit the other. */
var pendingRemove = null;
function removeQueueItemRemote(i){
  var it = (state.qs.queue || [])[i];
  if(!it) return;
  if(pendingRemove) commitRemove();
  pendingRemove = { id: it.id, t: setTimeout(commitRemove, 5000) };
  $('undoText').textContent = 'Removed “' + (it.title || 'item') + '”';
  $('undoBar').hidden = false;
  renderCurrentTab();
}
function commitRemove(){
  var p = pendingRemove; if(!p) return;
  pendingRemove = null; clearTimeout(p.t); $('undoBar').hidden = true;
  cmd('remove', { id: p.id }).then(function(){ poll(); }, function(){ renderCurrentTab(); });
}
function undoRemove(){
  var p = pendingRemove; if(!p) return;
  pendingRemove = null; clearTimeout(p.t); $('undoBar').hidden = true;
  renderCurrentTab();
}
function isRemoving(id){ return !!(pendingRemove && pendingRemove.id === id); }
function nowNextPerfHtml(){
  var on = state.qs.onScreen;
  if(!on){
    return '<div class="queue-empty-card">Nothing on screen yet.<br>Project something from Sermons, Bible or Songs.</div>';
  }
  var blanked = !!state.qs.blanked;
  var refClass = kindClass(on.kind);
  var clickable = state.qs.activeIndex != null;
  // Status + reference sit above the card now, not inside it — same split
  // the tablet layout already used. Sharing one box with the verse text
  // meant the status row ate into the space fitLiveText had to work with,
  // and once the text was actually sized to fill that space (see the
  // fitLiveText fixes above) the two visually ran together as one clump.
  var orphaned = !clickable;
  var html = '<div class="now-head">' + nowStatusHtml(blanked)
    + (orphaned ? '<span class="now-flag now-flag--warn">Not in your queue</span>' : '')
    + (on.readingAhead && !orphaned ? '<span class="now-flag">Reading ahead</span>' : '')
    + (on.reference ? '<span class="now-ref ' + refClass + '-ref">' + esc(on.reference) + '</span>' : '') + '</div>';
  html += '<div class="now-card perf' + (blanked ? ' now-card--blanked' : '') + (state.nowJustChanged ? ' flash' : '') + '"' + (clickable ? ' style="cursor:pointer" onclick="openQueueItemDetail(' + state.qs.activeIndex + ')"' : '') + '>'
    + '<div class="now-card-body">'
    + '<div class="now-text">' + esc(on.text) + '</div>'
    + '</div></div>';
  html += '<div class="next-card">'
    + '<div class="next-label-lg">NEXT' + (on.nextText ? ' — NOT ON SCREEN YET' : '') + '</div>'
    + '<div class="next-text-lg">' + (on.nextText ? esc(on.nextText) : 'End of this item — pick the next one below') + '</div>'
    + '</div>';
  return html;
}
function nowNextBigHtml(){
  var on = state.qs.onScreen;
  if(!on) return '<div class="preview-empty">Nothing on screen yet.</div>';
  var blanked = !!state.qs.blanked;
  var orphaned = state.qs.activeIndex == null;
  var nextLine = on.nextText ? esc(on.nextText) : 'End of this item — pick the next one from the queue';
  var flags = '';
  if(orphaned) flags += '<span class="now-flag now-flag--warn">Not in your queue</span>';
  else if(on.readingAhead) flags += '<span class="now-flag">Reading ahead</span>';
  return (flags ? '<div class="preview-now-flags">' + flags + '</div>' : '')
    + '<div class="preview-now' + (blanked ? ' now-card--blanked' : '') + (state.nowJustChanged ? ' flash' : '') + '"><div class="now-text">' + esc(on.text) + '</div></div>'
    + '<div class="preview-next-box">' + ICON_CHEVRON_RIGHT
    + '<div><div class="next-label" style="margin-bottom:4px">NEXT</div><div class="next-text">' + nextLine + '</div></div></div>';
}
function compactQueueStripHtml(){
  var q = state.qs.queue || [];
  if(q.length === 0) return '';
  var html = '<div class="qstrip-row"><div class="section-label">QUEUE</div><button class="viewall" onclick="openViewAllQueueSheet()">View all ' + ICON_CHEVRON_RIGHT + '</button></div>';
  html += '<div class="qstrip">';
  for(var i=0;i<q.length;i++){
    var it = q[i];
    var active = i === state.qs.activeIndex;
    var played = !active && it.played;
    html += '<button class="qstrip-card' + (played ? ' qstrip-card--played' : '') + '" data-kind="' + esc(it.kind) + '"' + (active ? ' style="outline:2px solid var(--live)"' : '') + ' onclick="openQueueItemDetail(' + i + ')">'
      + '<div class="qstrip-kind">' + (played ? ICON_CHECK : esc(it.kind).toUpperCase()) + '</div>'
      + '<div class="qstrip-title">' + esc(it.title) + '</div>'
      + '</button>';
  }
  html += '</div>';
  return html;
}
/** Shared by the phone's "View all" sheet, the phone's Edit mode, and the
 *  tablet's own queue list — editable swaps the normal tap-to-preview row
 *  for explicit Up/Down/Remove buttons (see moveQueueItemRemote), and
 *  richPreview (tablet only, which has the width to spare) adds the
 *  item's own first line of text instead of just its reference, so a real
 *  tablet's extra space goes toward actually reading the plan rather than
 *  sitting empty. */
/** Same grouping the desktop's own queue view uses (by contributor label,
 *  untagged items in one "Added on desktop" bucket, that bucket always
 *  last) — only surfaced here for a phone signed in as Operator, since
 *  that's the one role actually running the live service from this
 *  device and needing to see who contributed what at a glance. Everyone
 *  else still gets the plain flat list, unchanged. */
function queueGroupsFor(q){
  var UNTAGGED = ' desktop';
  var order = [];
  var map = {};
  for(var i=0;i<q.length;i++){
    var key = (q[i].source && q[i].source.label) ? q[i].source.label : UNTAGGED;
    if(!map[key]){ map[key] = []; order.push(key); }
    map[key].push(i);
  }
  var labels = order.filter(function(k){ return k !== UNTAGGED; });
  if(map[UNTAGGED]) labels.push(UNTAGGED);
  return labels.map(function(key){
    return { label: key === UNTAGGED ? 'Added on desktop' : key, indices: map[key] };
  });
}
function queueRowHtml(q, i, editable, richPreview){
  var it = q[i];
  var active = i === state.qs.activeIndex;
  var played = !active && it.played;
  var rowClass = 'qitem' + (played ? ' qitem--played' : '') + (editable ? ' qitem--editable' : '') + (isRemoving(it.id) ? ' is-removing' : '');
  var body = '<div class="qkind">' + (played ? ICON_CHECK + ' ' : '') + esc(it.kind).toUpperCase() + (it.slideCount > 1 ? ' \\u00b7 ' + it.slideCount + ' slides' : '') + (active ? ' \\u00b7 ON SCREEN' : '') + '</div>'
    + '<div class="qtitle">' + esc(it.title) + '</div>'
    + (it.subtitle ? '<div class="qsub">' + esc(it.subtitle) + '</div>' : '')
    + (richPreview && it.slides && it.slides[0] ? '<div class="qpreview">' + esc(it.slides[0].text) + '</div>' : '');
  if(editable){
    return '<div class="' + rowClass + '" data-kind="' + esc(it.kind) + '">'
      + '<div class="qitem-body">' + body + '</div>'
      + '<div class="qitem-editbar">'
      + '<button class="qitem-editbtn" aria-label="Move up" ' + (i === 0 ? 'disabled' : '') + ' onclick="moveQueueItemRemote(' + i + ',-1)">' + ICON_CHEVRON_UP + '</button>'
      + '<button class="qitem-editbtn" aria-label="Move down" ' + (i === q.length - 1 ? 'disabled' : '') + ' onclick="moveQueueItemRemote(' + i + ',1)">' + ICON_CHEVRON_DOWN + '</button>'
      + '<button class="qitem-editbtn qitem-editbtn--danger" aria-label="Remove" onclick="removeQueueItemRemote(' + i + ')">' + ICON_TRASH + '</button>'
      + '</div></div>';
  }
  return '<button class="' + rowClass + '" data-kind="' + esc(it.kind) + '" onclick="openQueueItemDetail(' + i + ')">' + body + '</button>';
}
function restOfQueueHtml(includeActive, editable, richPreview){
  var q = state.qs.queue || [];
  if(q.length === 0) return includeActive ? '<div class="empty">Queue is empty.</div>' : '';
  var isOperator = getContributorLabel() === 'Operator';
  var groups = isOperator ? queueGroupsFor(q) : [{ label: null, indices: q.map(function(_, i){ return i; }) }];
  var showGroupHeaders = isOperator && groups.length > 1;
  var html = includeActive ? '' : '<div class="section-label">QUEUE' + (editable ? ' — tap ' + ICON_CHEVRON_UP + '/' + ICON_CHEVRON_DOWN + ' to reorder' : '') + '</div>';
  for(var g=0; g<groups.length; g++){
    var group = groups[g];
    var rows = '';
    for(var gi=0; gi<group.indices.length; gi++){
      var i = group.indices[gi];
      if(i === state.qs.activeIndex && !includeActive) continue;
      rows += queueRowHtml(q, i, editable, richPreview);
    }
    if(!rows) continue;
    if(showGroupHeaders){
      html += '<div class="qgroup-header">' + esc(group.label) + '<span class="qgroup-count">' + group.indices.length + '</span></div>';
    }
    html += '<div class="qlist">' + rows + '</div>';
  }
  return html;
}
function openViewAllQueueSheet(){
  openGenericSheet('Full Queue', restOfQueueHtml(true));
}
/** Writes html into container.innerHTML, but ONLY when it actually differs
 *  from what this exact call site last wrote there — and when it does need
 *  to change, preserves whatever the user has scrolled scrollSel (or the
 *  container itself, if scrollSel is falsy) to.
 *
 *  Exists because the remote polls the server every second regardless of
 *  whether anything actually changed (see poll() below), and several
 *  containers — the queue list, an open item's detail view, the preview
 *  pane — get unconditionally rebuilt on every one of those ticks. Rebuilding
 *  means replacing innerHTML, which destroys and recreates any scrollable
 *  element inside it, snapping its scrollTop back to 0. A real finger-swipe
 *  rarely finishes inside that ~1s window, so this reads as "doesn't
 *  scroll" rather than "scrolls, then snaps back" — same root cause in
 *  every case the callers below use this for.
 *
 *  viewKey distinguishes "the same logical view, content updated" (worth
 *  preserving the CURRENT live scroll position) from "a genuinely different
 *  view just switched in" (starts fresh — nothing to preserve) — several
 *  call sites share one container across genuinely different views (e.g.
 *  #tabletList is Sermons' list one moment, Queue's the next; the preview
 *  pane is "now playing" one moment, a tapped item's detail the next), so
 *  comparing html alone isn't enough: two different views can coincidentally
 *  produce the same markup at some point, or — the common case — the view
 *  key changes precisely when preserving scroll would be wrong.
 *
 *  Returns whether it actually rebuilt (false = nothing to do, scroll is
 *  already whatever it was). */
function setHtmlPreservingScroll(container, html, viewKey, scrollSel){
  if(!container) return false;
  var sameView = container.dataset.viewKey === viewKey;
  if(sameView && container.__lastHtml === html) return false;
  var savedTop = null;
  if(sameView){
    var oldEl = scrollSel ? container.querySelector(scrollSel) : container;
    if(oldEl) savedTop = oldEl.scrollTop;
  }
  container.innerHTML = html;
  container.__lastHtml = html;
  container.dataset.viewKey = viewKey;
  if(savedTop != null){
    var newEl = scrollSel ? container.querySelector(scrollSel) : container;
    if(newEl) newEl.scrollTop = savedTop;
  }
  return true;
}
function renderQueueTab(){
  var phone = $('view-queue');
  if(phone){
    if(state.queueEditMode){
      // Editing is a different, less time-pressured task than running the
      // service live — swapping to the full list (same shape the tablet and
      // the "View all" sheet already use) rather than cramming Up/Down/
      // Remove into the compact performance-mode strip.
      setHtmlPreservingScroll(phone, queueHeaderHtml() + restOfQueueHtml(true, true, false), 'edit', '.qlist');
    } else {
      // The perf-mode view genuinely does have content that must update
      // every poll — nowNextPerfHtml() shows the live on-screen text, which
      // can change independently of the queue itself (reading ahead into
      // the next verse, for instance) — so it can't just be skip-if-
      // unchanged like the edit list above. Splitting the shell from its
      // two pieces lets each update (or not) on its own terms: the strip
      // only rebuilds — and only then loses its horizontal scroll — when
      // the queue itself actually changed, not on every unrelated tick.
      if(phone.dataset.viewKey !== 'perf'){
        phone.innerHTML = '<div id="queueHeaderSlot">' + queueHeaderHtml() + '</div><div id="queuePerfNow"></div><div id="queuePerfStrip"></div>';
        phone.dataset.viewKey = 'perf';
      }
      setHtmlPreservingScroll($('queuePerfNow'), nowNextPerfHtml(), 'now', '.now-card-body');
      setHtmlPreservingScroll($('queuePerfStrip'), compactQueueStripHtml(), 'strip', '.qstrip');
      fitLiveText(phone.querySelector('.now-card.perf .now-card-body'), 34, 20);
      var nextText = phone.querySelector('.next-card .next-text-lg');
      if(nextText) nextText.parentNode.classList.toggle('next-cut', nextText.scrollHeight > nextText.clientHeight + 1);
    }
  }

  var list = $('tabletList');
  if(list && state.tab === 'queue'){
    var wasQueue = list.dataset.viewKey === 'queue';
    var rebuilt = setHtmlPreservingScroll(
      list,
      transportInlineHtml() + queueHeaderHtml() + '<div class="scroll">' + restOfQueueHtml(true, state.queueEditMode, true) + '</div>',
      'queue', '.scroll'
    );
    // Arriving fresh from another tab (Sermons/Bible/Songs all share this
    // same element) has nothing of its own to preserve — restore whatever
    // this tab's own scroll position was the last time it was left, same
    // as before. A same-tab content update already preserved the live
    // position itself, above.
    if(rebuilt && !wasQueue) restoreTabletScroll('queue');
  }
  renderTabletPreview();
}

function renderTabletPreview(){
  var pane = $('tabletPreview');
  if(!pane) return;
  // Same poll-vs-scroll problem as renderQueueTab()/refreshOpenDetailSheet()
  // above, a third time: this pane is rebuilt every poll tick regardless of
  // tab, so scrolling a long passage/quote/song here (or the "now playing"
  // box, for a long one) used to get silently undone within about a second.
  if(state.tab === 'queue'){
    if(state.detailIndex != null && state.qs.queue && state.qs.queue[state.detailIndex]){
      setHtmlPreservingScroll(pane, '<div class="preview-sheet-inline">' + queueDetailInnerHtml(state.detailIndex) + '</div>', 'detail-' + state.detailIndex, '.slide-list, .sheet-text');
      return;
    }
    renderTabletLive(pane, '');
    return;
  }
  if(!state.selected){
    // With something on screen, the pane goes on showing it while the operator searches, so the live words stay in sight; a short line
    // says where a result's preview will appear. With nothing on screen it says only that.
    if(state.qs.onScreen){ renderTabletLive(pane, '<div class="preview-hint">Tap a result to preview it here. Nothing goes on screen until you tap Project.</div>'); return; }
    setHtmlPreservingScroll(pane, '<div class="preview-empty">Select a result on the left to preview it here.<br>Nothing goes on screen until you tap Project.</div>', 'empty', null);
    return;
  }
  var selectedKey = 'selected-' + state.selected.kind + '|' + (state.selected.title || '') + '|' + (state.selected.meta || '');
  setHtmlPreservingScroll(pane, '<div class="preview-sheet-inline">' + previewInnerHtml(state.selected) + '</div>', selectedKey, '.slide-list, .sheet-text');
}

/** The tablet's right pane as the live view: what is on screen and what comes next, with an optional line under it. */
function renderTabletLive(pane, footHtml){
  setHtmlPreservingScroll(
    pane,
    '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">'
      + nowStatusHtml(!!state.qs.blanked)
      + (state.qs.onScreen && state.qs.onScreen.reference ? '<span class="now-ref" style="margin-left:auto;font-size:13px;color:var(--sage)">' + esc(state.qs.onScreen.reference) + '</span>' : '')
      + '</div>'
      + nowNextBigHtml() + footHtml,
    footHtml ? 'now-hint' : 'now', '.preview-now'
  );
  fitLiveText(pane.querySelector('.preview-now'), 36, 20);
}

/* ── Item detail view (queue) — tap a queue item to see the whole thing,
   tap any slide/verse within it to project that slide immediately. ──── */
function queueDetailInnerHtml(i){
  var it = (state.qs.queue || [])[i];
  if(!it) return '<div class="empty">That item is no longer in the queue.</div>';
  var activeSlide = (i === state.qs.activeIndex) ? state.qs.activeSlide : -1;
  var slides = it.slides || [];
  var html = '<div class="sheet-title">' + esc(it.title) + '</div>'
    + (it.subtitle ? '<div class="sheet-meta ' + kindClass(it.kind) + '">' + esc(it.subtitle) + '</div>' : '');
  if(slides.length === 0){
    html += '<div class="empty">No detail text available — Project will still show the title slide.</div>'
      + '<div class="sheet-actions"><button class="btn-project" onclick="projectQueueItem(' + esc(JSON.stringify(String(it.id))) + ')">Project ▸</button></div>';
    return html;
  }
  html += '<div class="slide-list">';
  for(var s=0;s<slides.length;s++){
    var sl = slides[s];
    var isLive = (s === activeSlide);
    html += '<button class="slide-row' + (isLive ? ' live' : '') + '" onclick="projectQueueItem(' + esc(JSON.stringify(String(it.id))) + ',' + s + ')">';
    if(sl.label || isLive){
      html += '<div class="slide-label">' + (sl.label ? esc(sl.label) : '') + (isLive ? ' <span class="live-tag">\\u25cf LIVE</span>' : '') + '</div>';
    }
    html += '<div class="slide-text">' + esc(sl.text) + '</div></button>';
  }
  html += '</div><div class="sheet-hint">Tap any part to project it now</div>';
  return html;
}
/** Project a queue item (or one of its pages) from its full page, then show the live view like every other way of projecting.
 *  A tap that did not go through leaves the page open (cmd has already said why). */
function projectQueueItem(id, slide){
  return (slide == null ? cmd('project', { id: id }) : cmd('project-at', { id: id, slide: slide })).then(afterProjectFromSheet, function(){});
}
/** The open item sheet follows its item when items are added, removed or moved above it, and closes with a note when the item is gone (it was bound to a
 *  position, so it turned into another item under the finger). */
function followDetailItem(){
  if(state.detailIndex == null || !state.detailId) return;
  var q = state.qs.queue || [];
  var at = -1;
  for(var k = 0; k < q.length; k++) if(q[k].id === state.detailId){ at = k; break; }
  if(at === state.detailIndex) return;
  if(at >= 0){ state.detailIndex = at; return; }
  var ov = $('sheetOverlay');
  var showing = (ov && ov.classList.contains('active') && ov.classList.contains('detail-mode')) || isTabletLayout();
  state.detailIndex = null; state.detailId = null;
  if(!showing) return;
  closeSheet();
  toast('That item was taken out of the service.', true);
}
function openQueueItemDetail(i){
  state.selected = null;
  state.detailIndex = i;
  state.detailId = ((state.qs.queue || [])[i] || {}).id || null;
  if(isTabletLayout()){
    closeSheet();
    renderTabletPreview();
    return;
  }
  var body = $('sheetBody');
  if(body) body.innerHTML = '<div class="sheet-grip"></div>' + queueDetailInnerHtml(i);
  var overlay = $('sheetOverlay');
  if(overlay){ overlay.classList.add('active'); overlay.classList.add('detail-mode'); }
}

function newService(){
  if(!confirm('Clear the current queue and start a new service?')) return;
  cmd('new-service').then(function(){ toast('Started a new service'); closeSheet(); });
}
function saveQueueSheet(){
  openGenericSheet('Save this service', ''
    + '<input class="name-input" id="saveNameInput" placeholder="e.g. Sunday Service — ' + new Date().toLocaleDateString() + '" autocomplete="off"/>'
    + '<button class="btn-project" style="padding:15px;border-radius:13px" onclick="doSaveQueue()">Save</button>');
  setTimeout(function(){ var i = $('saveNameInput'); if(i) i.focus(); }, 150);
}
function doSaveQueue(){
  var name = ($('saveNameInput') || {}).value || '';
  if(!name.trim()){ toast('Type a name first'); return; }
  sendSaveQueue(name.trim(), 'ask');
}
/* BORN answers once the file is written: { ok: false } when it could not be (a full disk, a folder it may not write to), and
   { exists: true } (nothing saved) when a saved service already has that name, so the phone asks before replacing it.
   "Saved" is said only when BORN said so; a dropped connection or a refusal says it was not saved. */
function sendSaveQueue(name, onExisting){
  cmd('save-queue', { name: name, onExisting: onExisting }).then(function(r){
    return r.status === 200 ? r.json().catch(function(){ return { ok: false }; }) : { ok: true };
  }).then(function(res){
    if(res && res.exists){ askReplaceSaved(name); return; }
    if(!res || res.ok === false){
      toast('Couldn’t save “' + name + '” on the computer. Its folder may be full or read-only.', true);
      return;
    }
    toast('Saved “' + (res.name || name) + '”');
    closeSheet();
  }).catch(function(e){
    toast('“' + name + '” was not saved. ' + (e && e.message === 'offline' ? 'Not connected to BORN.' : 'Check the connection and try again.'), true);
  });
}
/* A saved service already has this name: Cancel (the default), Keep both (saved as "Name (2)"), or Replace it. */
var pendingSaveName = '';
function askReplaceSaved(name){
  pendingSaveName = name;
  openGenericSheet('Save this service', ''
    + '<div class="empty" style="text-align:left;padding:4px 2px 14px">A saved service called “' + esc(name) + '” already exists.</div>'
    + '<div style="display:flex;flex-direction:column;gap:8px">'
    + '<button class="btn-project" id="saveAskCancel" style="padding:15px;border-radius:13px;font-size:15.5px;font-weight:800" onclick="closeSheet()">Cancel</button>'
    + '<button class="retrybtn" onclick="saveQueueAs(&quot;keep-both&quot;)">Keep both</button>'
    + '<button class="retrybtn" onclick="saveQueueAs(&quot;replace&quot;)">Replace it</button>'
    + '</div>');
  setTimeout(function(){ var b = $('saveAskCancel'); if(b) b.focus(); }, 0);
}
function saveQueueAs(onExisting){ sendSaveQueue(pendingSaveName, onExisting); }
function openSavedSheet(){
  openGenericSheet('Open a saved service', '<div id="savedListBody">Loading…</div>');
  getJSON('/api/services/recent').then(function(list){
    var body = $('savedListBody');
    if(!body) return;
    if(!list || list.length === 0){ body.innerHTML = '<div class="empty">No saved services yet.</div>'; return; }
    var html = '<div style="display:flex;flex-direction:column;gap:8px">';
    for(var i=0;i<list.length;i++){
      html += '<div style="display:flex;gap:6px;align-items:stretch">'
        + '<button class="saved-item" style="flex:1" onclick="doOpenSaved(' + i + ')">'
        + '<span class="saved-name">' + esc(list[i].name) + '</span>'
        + '<span class="saved-when">' + new Date(list[i].mtimeMs).toLocaleDateString() + '</span>'
        + '</button>'
        + '<button class="filebtn" title="Add its items to the current queue, instead of replacing it" onclick="doImportSaved(' + i + ')">' + ICON_PLUS + '</button>'
        + '</div>';
    }
    html += '</div>';
    body.innerHTML = html;
    window._savedList = list;
  }).catch(function(){ sheetLoadFailed('savedListBody', openSavedSheet); });
}
function doOpenSaved(i){
  var item = (window._savedList || [])[i];
  if(!item) return;
  if(!confirm('Replace the current queue with “' + item.name + '”?')) return;
  cmd('open-service', { path: item.path }).then(function(){
    toast('Loaded “' + item.name + '”');
    closeSheet();
  });
}
/** Additive alongside doOpenSaved (which replaces the whole queue) —
 *  combines a separately-saved file into the current queue instead, so
 *  combining the song leader's and the preacher's own saved services
 *  doesn't require only one to be open at a time. Non-destructive, so no
 *  confirmation needed. */
function doImportSaved(i){
  var item = (window._savedList || [])[i];
  if(!item) return;
  cmd('import-service', { path: item.path }).then(function(){
    toast('Added “' + item.name + '” to the queue');
    closeSheet();
  });
}

/* ── Prepared-list draft: build privately, send as one batch ─────────
   Distinct from the queue tab's "Save"/"Open" (which act on the one shared
   live queue) — this is a contributor's own not-yet-shared list, kept only
   on their device until they explicitly send it. */
function addToDraft(item){
  var entry = { kind: item.kind, title: item.title, meta: item.meta || '', payload: item.payload };
  state.draft = (state.draft || []).concat([entry]);
  saveDraft(state.draft);
  refreshQueueHeader();
}
function removeDraftItem(i){
  state.draft = (state.draft || []).slice();
  state.draft.splice(i, 1);
  saveDraft(state.draft);
  renderDraftSheet();
  refreshQueueHeader();
}
function openDraftSheet(){
  renderDraftSheet();
}
function renderDraftSheet(){
  var draft = state.draft || [];
  var label = getContributorLabel();
  var html = '';
  if(!label){
    html += '<div class="empty">Set a name first so the operator knows whose list this is.</div>'
      + '<input class="name-input" id="contributorNameInput" placeholder="e.g. Song Leader, Preacher" autocomplete="off"/>'
      + '<button class="btn-project" style="padding:12px;border-radius:13px" onclick="doSetContributorName()">Save name</button>';
  } else {
    html += '<div class="sheet-meta" style="margin-bottom:2px">Contributing as <strong>' + esc(label) + '</strong> — '
      + '<button class="link-btn" onclick="promptChangeContributorName()">change</button></div>';
  }
  if(draft.length === 0){
    html += '<div class="empty">Nothing in your list yet — add items from Sermons, Bible or Songs, then come back here to send them.</div>';
  } else {
    html += '<div style="display:flex;flex-direction:column;gap:8px">';
    for(var i=0;i<draft.length;i++){
      var it = draft[i];
      html += '<div class="qitem qitem--editable" data-kind="' + esc(it.kind) + '">'
        + '<div class="qitem-body"><div class="qkind">' + esc(it.kind).toUpperCase() + '</div>'
        + '<div class="qtitle">' + esc(it.title) + '</div>'
        + (it.meta ? '<div class="qsub">' + esc(it.meta) + '</div>' : '') + '</div>'
        + '<div class="qitem-editbar"><button class="qitem-editbtn qitem-editbtn--danger" aria-label="Remove" onclick="removeDraftItem(' + i + ')">' + ICON_TRASH + '</button></div>'
        + '</div>';
    }
    html += '</div>';
    if(label){
      html += '<button class="btn-project" style="padding:15px;border-radius:13px;margin-top:4px" onclick="sendDraftToOperator()">Send '
        + draft.length + ' item' + (draft.length === 1 ? '' : 's') + ' to operator</button>';
    }
  }
  openGenericSheet('My list', html);
  if(!label){
    setTimeout(function(){ var i = $('contributorNameInput'); if(i) i.focus(); }, 150);
  }
}
function doSetContributorName(){
  var v = ($('contributorNameInput') || {}).value || '';
  v = v.trim();
  if(!v){ toast('Type a name first'); return; }
  setContributorLabel(v);
  renderDraftSheet();
  refreshQueueHeader();
}
/** "Change" from the My List sheet — the same selectable role grid the
 *  first-connect prompt uses (chooseRole below), not a free-type box, so
 *  switching from Operator to Song Leader (say) is a tap, not typing a name
 *  you have to get exactly right twice. */
function promptChangeContributorName(){
  var current = getContributorLabel();
  var html = '<div class="role-grid">';
  for(var i=0;i<ROLE_OPTIONS.length;i++){
    var isCurrent = ROLE_OPTIONS[i] === current;
    html += '<button class="role-chip' + (isCurrent ? ' role-chip--active' : '') + '" onclick="chooseRoleFromChangeSheet(\\'' + ROLE_OPTIONS[i] + '\\')">'
      + esc(ROLE_OPTIONS[i]) + (isCurrent ? ' ' + ICON_CHECK : '') + '</button>';
  }
  var customCurrent = ROLE_OPTIONS.indexOf(current) === -1 ? current : '';
  html += '<button class="role-chip role-chip--other' + (customCurrent ? ' role-chip--active' : '') + '" onclick="showChangeRoleCustomInput()">'
    + (customCurrent ? esc(customCurrent) + ' ' + ICON_CHECK : 'Other…') + '</button>'
    + '<input class="name-input" id="changeRoleCustomInput" placeholder="Type a name…" autocomplete="off" style="display:none" value="' + esc(customCurrent) + '"/>'
    + '<button class="btn-primary" id="changeRoleSaveBtn" style="display:none;padding:12px;border-radius:13px" onclick="saveChangeRoleCustom()">Save</button>'
    + '</div>';
  openGenericSheet('Change name', html);
}
function chooseRoleFromChangeSheet(label){
  setContributorLabel(label);
  if(label !== 'Operator') state.queueEditMode = false;
  renderDraftSheet();
  refreshQueueHeader();
}
function showChangeRoleCustomInput(){
  var input = $('changeRoleCustomInput');
  var btn = $('changeRoleSaveBtn');
  if(input) input.style.display = 'block';
  if(btn) btn.style.display = 'block';
  if(input) input.focus();
}
function saveChangeRoleCustom(){
  var v = ($('changeRoleCustomInput') || {}).value || '';
  v = v.trim();
  if(!v) return;
  chooseRoleFromChangeSheet(v);
}
function sendDraftToOperator(){
  var draft = state.draft || [];
  if(draft.length === 0) return;
  var contributor = getContributor();
  if(!contributor){ toast('Set a name first'); return; }
  cmd('queue-batch', { items: draft, contributor: contributor }).then(function(){
    toast('Sent ' + draft.length + ' item' + (draft.length === 1 ? '' : 's') + ' as ' + contributor.label);
    state.draft = [];
    saveDraft(state.draft);
    closeSheet();
    refreshQueueHeader();
  });
}

/* ── Sermons tab ───────────────────────────────────────────────────── */
function renderSermonsTab(){
  var html = '<div class="sticky-head">'
    + '<div class="searchbar">'
    + '<div class="searchbox"><span>' + ICON_SEARCH + '</span><input id="sermonInput" placeholder="Search sermon quotes…" value="' + esc(state.sermonQuery) + '" onkeydown="if(event.key===\\'Enter\\')runSermonSearch()"/></div>'
    + '<button class="gobtn" onclick="runSermonSearch()">Go</button>'
    + '</div>'
    + '<div class="datebar"><input id="sermonDateInput" class="date-input" placeholder="Optional date filter — e.g. 63-0825E" value="' + esc(state.sermonDate) + '" onkeydown="if(event.key===\\'Enter\\')runSermonSearch()"/></div>'
    + '<div class="livebar-slot" id="livebar-sermons">' + liveBarHtml() + '</div>'
    + '</div>'
    + '<div class="results" id="sermonResultsBox">' + sermonResultsHtml() + '</div>';

  var phone = $('view-sermons');
  if(phone) phone.innerHTML = html;

  var list = $('tabletList');
  if(list && state.tab === 'sermons'){
    list.innerHTML = '<h2>Sermons</h2>'
      + transportInlineHtml()
      + '<div style="display:flex;gap:8px;margin-bottom:10px">'
      + '<div class="searchbox" style="flex:1"><span>' + ICON_SEARCH + '</span><input id="sermonInputT" placeholder="Search sermon quotes…" value="' + esc(state.sermonQuery) + '" onkeydown="if(event.key===\\'Enter\\')runSermonSearch(true)"/></div>'
      + '<button class="gobtn" onclick="runSermonSearch(true)">Go</button>'
      + '</div>'
      + '<div class="datebar" style="margin-bottom:16px"><input id="sermonDateInputT" class="date-input" placeholder="Optional date filter — e.g. 63-0825E" value="' + esc(state.sermonDate) + '" onkeydown="if(event.key===\\'Enter\\')runSermonSearch(true)"/></div>'
      + '<div class="livebar-slot" id="livebar-sermonsT" style="margin-bottom:12px">' + liveBarHtml() + '</div>'
      + '<div class="scroll" id="sermonResultsBoxT">' + sermonResultsHtml() + '</div>';
    list.dataset.viewKey = 'sermons';
    restoreTabletScroll('sermons');
  }
  renderTabletPreview();
}
var sermonSearchSeq = 0;
var SEARCH_LOST = "Couldn't reach BORN — check the connection and search again.";
function runSermonSearch(tablet){
  var q = ((tablet ? $('sermonInputT') : $('sermonInput')) || {}).value || '';
  q = q.trim();
  var dateEl = tablet ? $('sermonDateInputT') : $('sermonDateInput');
  var dateCode = ((dateEl || {}).value || '').trim();
  state.sermonDate = dateCode;
  if(!q) return;
  state.sermonQuery = q;
  var boxIds = ['sermonResultsBox','sermonResultsBoxT'];
  boxIds.forEach(function(id){ var el = $(id); if(el) el.innerHTML = '<div class="empty">Searching…</div>'; });
  var url = '/api/search/sermons?q=' + encodeURIComponent(q) + (dateCode ? '&date=' + encodeURIComponent(dateCode) : '');
  var seq = ++sermonSearchSeq;
  getJSON(url).then(function(rows){
    if(seq !== sermonSearchSeq) return; // a newer search already won
    state.sermonResults = rows || [];
    boxIds.forEach(function(id){ var el = $(id); if(el) el.innerHTML = sermonResultsHtml(); });
  }).catch(function(){
    if(seq !== sermonSearchSeq) return;
    boxIds.forEach(function(id){ var el = $(id); if(el) el.innerHTML = '<div class="empty">' + esc(SEARCH_LOST) + '</div>'; });
  });
}
function sermonResultsHtml(){
  var rows = state.sermonResults;
  if(!state.sermonQuery) return sermonBrowseChipsHtml();
  if(!rows || rows.length === 0) return '<div class="empty">No results for “' + esc(state.sermonQuery) + '”' + (state.sermonDate ? ' on ' + esc(state.sermonDate) : '') + '.</div>';
  // 200 == MAX_REMOTE_RESULTS (src/shared/searchLimits.ts) — the server
  // already truncates there, so hitting it here means "at least this many."
  var countLabel = (rows.length >= 200 ? rows.length + '+' : rows.length) + ' RESULT' + (rows.length === 1 ? '' : 'S');
  var html = '<div class="section-label">' + countLabel + '</div>';
  for(var i=0;i<rows.length;i++){
    var q = rows[i];
    html += '<button class="ritem" onclick="selectSermon(' + i + ')">'
      + '<div class="rtitle">' + esc(q.sermonTitle) + '</div>'
      + '<div class="rmeta sermon">' + esc(qmeta(q)) + '</div>'
      + '<div class="rsnippet">' + (q.highlightedText || esc(q.text).slice(0,160)) + '</div>'
      + '</button>';
  }
  return html;
}
function selectSermon(i){
  var q = state.sermonResults[i];
  // A source row can legitimately span several numbered paragraphs
  // ("156-157") — q.slides is the same one-paragraph-per-slide split
  // quoteToItem() computes everywhere else (server-side, so it can never
  // drift from it). Without this the preview fell back to .html below and
  // showed the whole multi-paragraph span as one undivided block, even
  // though projecting it already split correctly.
  var slides = (q.slides || []).map(function(sl){ return { text: sl.text, label: sl.marker ? ('¶' + sl.marker) : '' }; });
  state.selected = {
    kind: 'sermon',
    title: q.sermonTitle,
    meta: qmeta(q),
    slides: slides,
    html: q.highlightedText || esc(q.text),
    payload: { quote: q, query: state.sermonQuery }
  };
  openPreview();
}

/* ── Sermons: lightweight Browse (Date / Series / Recent) ────────────
   Shown in place of the empty-search hint. Date and Series both drill into
   a sermon's full paragraph list (tap any part to project it, same freedom
   as the queue detail view); Recent re-opens a past quote the same way a
   fresh search result does — Queue/Project, nothing projects by accident. */
function sermonBrowseChipsHtml(){
  return '<div class="browse-chip-row">'
    + '<button class="browse-chip" onclick="openOnThisDay()">' + ICON_CALENDAR + '<span>Date</span></button>'
    + '<button class="browse-chip" onclick="openSeriesList()">' + ICON_BOOK + '<span>Series</span></button>'
    + '<button class="browse-chip" onclick="openRecentSermons()">' + ICON_CLOCK + '<span>Recently Played</span></button>'
    + '</div>'
    + '<div class="empty">Search for a word or phrase, or browse above.</div>';
}
function sermonListSheetHtml(list, onTap){
  if(!list || list.length === 0) return '<div class="empty">Nothing here.</div>';
  var html = '<div class="qlist">';
  for(var i=0;i<list.length;i++){
    var s = list[i];
    html += '<button class="qitem" data-kind="quote" onclick="(' + onTap + ')(' + i + ')">'
      + '<div class="qkind">' + esc(s.date_code || '') + '</div>'
      + '<div class="qtitle">' + esc(s.title) + '</div>'
      + '</button>';
  }
  html += '</div>';
  return html;
}
function openOnThisDay(){
  openGenericSheet('On This Day', '<div id="onThisDayBody" class="empty">Loading…</div>');
  getJSON('/api/sermons/on-this-day').then(function(rows){
    window._onThisDay = rows || [];
    var body = $('onThisDayBody');
    if(body) body.outerHTML = '<div id="onThisDayBody">' + sermonListSheetHtml(window._onThisDay, 'pickOnThisDay') + '</div>';
  }).catch(function(){ sheetLoadFailed('onThisDayBody', openOnThisDay); });
}
function pickOnThisDay(i){
  var s = window._onThisDay[i];
  if(!s) return;
  openSermonDetailSheet(s.id, s.title, s.date_code);
}
function openSeriesList(){
  openGenericSheet('Series', '<div id="seriesListBody" class="empty">Loading…</div>');
  getJSON('/api/sermons/series').then(function(rows){
    window._series = rows || [];
    var html = '<div class="qlist">';
    for(var i=0;i<window._series.length;i++){
      var s = window._series[i];
      html += '<button class="qitem" data-kind="quote" onclick="pickSeries(' + i + ')">'
        + '<div class="qkind">' + (s.s ? s.s.length : 0) + ' SERMONS</div>'
        + '<div class="qtitle">' + esc(s.n) + '</div>'
        + '</button>';
    }
    html += '</div>';
    var body = $('seriesListBody');
    if(body) body.outerHTML = '<div id="seriesListBody">' + html + '</div>';
  }).catch(function(){ sheetLoadFailed('seriesListBody', openSeriesList); });
}
function pickSeries(i){
  var series = window._series[i];
  if(!series) return;
  openGenericSheet(series.n, '<div id="seriesSermonsBody" class="empty">Loading…</div>');
  getJSON('/api/sermons/by-ids?ids=' + series.s.join(',')).then(function(rows){
    window._seriesSermons = rows || [];
    var body = $('seriesSermonsBody');
    if(body) body.outerHTML = '<div id="seriesSermonsBody">' + sermonListSheetHtml(window._seriesSermons, 'pickSeriesSermon') + '</div>';
  }).catch(function(){ sheetLoadFailed('seriesSermonsBody', function(){ pickSeries(i); }); });
}
function pickSeriesSermon(i){
  var s = window._seriesSermons[i];
  if(!s) return;
  openSermonDetailSheet(s.id, s.title, s.date_code);
}
function openSermonDetailSheet(sermonId, title, dateCode){
  openGenericSheet(title, '<div id="sermonDetailBody" class="empty">Loading…</div>');
  getJSON('/api/sermons/' + sermonId + '/paragraphs').then(function(paras){
    window._sermonDetailParas = paras || [];
    // Flatten each row's own one-paragraph-per-slide split into one flat,
    // tap-to-project list — a source row can span several numbered
    // paragraphs ("156-157"), and without this every one of them showed as
    // a single row with both paragraphs' text run together. Each flattened
    // row remembers which source row and which of its slides it came from,
    // so a tap projects exactly that paragraph, not the whole source row.
    window._sermonDetailSlides = [];
    var html = '<div class="sheet-meta sermon">' + esc(dateCode || '') + '</div><div class="slide-list">';
    for(var i=0;i<paras.length;i++){
      var p = paras[i];
      var slides = (p.slides && p.slides.length) ? p.slides : [{ text: p.text, marker: null }];
      for(var s=0;s<slides.length;s++){
        var sl = slides[s];
        var flatIdx = window._sermonDetailSlides.length;
        window._sermonDetailSlides.push({ paraIndex: i, slideIndex: s });
        html += '<button class="slide-row" onclick="projectSermonParagraph(' + flatIdx + ')">'
          + '<div class="slide-label">¶' + esc(sl.marker || p.paragraphRef) + '</div>'
          + '<div class="slide-text">' + esc(sl.text) + '</div></button>';
      }
    }
    html += '</div><div class="sheet-hint">Tap any part to project it now</div>';
    var body = $('sermonDetailBody');
    if(body) body.outerHTML = '<div id="sermonDetailBody">' + html + '</div>';
  }).catch(function(){ sheetLoadFailed('sermonDetailBody', function(){ openSermonDetailSheet(sermonId, title, dateCode); }); });
}
function projectSermonParagraph(flatIdx){
  var ref = (window._sermonDetailSlides || [])[flatIdx];
  if(!ref) return;
  var p = (window._sermonDetailParas || [])[ref.paraIndex];
  if(!p) return;
  // ends on the live view like every other way of projecting; a tap that did not go through leaves the page open
  cmd('project-sermon', { quote: p, query: '', slide: ref.slideIndex }).then(afterProjectFromSheet, function(){});
}
function openRecentSermons(){
  openGenericSheet('Recently Played', '<div id="recentSermonsBody" class="empty">Loading…</div>');
  getJSON('/api/sermons/recent').then(function(rows){
    window._recentSermons = rows || [];
    var html;
    if(window._recentSermons.length === 0){
      html = '<div class="empty">Sermon quotes you queue or project show up here.</div>';
    } else {
      html = '';
      for(var i=0;i<window._recentSermons.length;i++){
        var q = window._recentSermons[i];
        html += '<button class="ritem" onclick="selectRecentSermon(' + i + ')">'
          + '<div class="rtitle">' + esc(q.sermonTitle) + '</div>'
          + '<div class="rmeta sermon">' + esc(qmeta(q)) + '</div>'
          + '<div class="rsnippet">' + esc(String(q.text || '').replace(/^ *[0-9]+([-–][0-9]+)? +/, '')).slice(0,160) + '</div>'
          + '</button>';
      }
    }
    var body = $('recentSermonsBody');
    if(body) body.outerHTML = '<div id="recentSermonsBody">' + html + '</div>';
  }).catch(function(){ sheetLoadFailed('recentSermonsBody', openRecentSermons); });
}
function selectRecentSermon(i){
  var q = window._recentSermons[i];
  if(!q) return;
  closeSheet();
  var slides = (q.slides || []).map(function(sl){ return { text: sl.text, label: sl.marker ? ('¶' + sl.marker) : '' }; });
  state.selected = {
    kind: 'sermon',
    title: q.sermonTitle,
    meta: qmeta(q),
    slides: slides,
    full: q.text,
    payload: { quote: q, query: '' }
  };
  openPreview();
}

/* ── Bible tab ─────────────────────────────────────────────────────── */
/* The lists the tabs browse (Bible books, all songs) are read when the page opens and again when their tab is opened after a failure or after a minute,
   so a song added on the computer appears; a read that fails says so with Try again, instead of "Loading…" for ever or an untrue "No songs found". */
var libLoaded = {};
var LIB_FRESH_MS = 60000;
function libLoad(name, url, apply){
  libLoaded[name] = { at: Date.now(), state: 'loading' };
  return getJSONT(url, 12000).then(function(rows){ libLoaded[name] = { at: Date.now(), state: 'ok' }; apply(rows); }, function(){
    libLoaded[name] = { at: Date.now(), state: 'error' };
    renderCurrentTab();
  });
}
function libFailed(name){ return !!(libLoaded[name] && libLoaded[name].state === 'error'); }
function libErrorHtml(name){
  return '<div class="empty">The list could not be read from BORN.<div style="margin-top:12px"><button class="retrybtn" onclick="reloadLibrary(&quot;' + name + '&quot;)">Try again</button></div></div>';
}
function reloadLibrary(name){
  if(name === 'bible') loadBibleBooks(); else if(name === 'songs') loadSongs();
  renderCurrentTab();
}
/** Opening a tab reads its list again when it failed or is more than a minute old. */
function refreshLibraryFor(tab){
  var name = tab === 'bible' ? 'bible' : tab === 'songs' ? 'songs' : null;
  if(!name) return;
  var l = libLoaded[name];
  if(!l || l.state === 'error' || (l.state === 'ok' && Date.now() - l.at > LIB_FRESH_MS)) reloadLibrary(name);
}
function loadBibleBooks(){
  libLoad('bible', '/api/bible/books', function(books){ state.bibleBooks = books || []; if(state.tab === 'bible') renderBibleTab(); });
}
/** Whatever the desktop app currently has selected — the remote has no
 *  translation picker of its own, it just reflects this. */
function currentTranslation(){ return (state.qs && state.qs.bibleTranslation) || 'KJV'; }
function bibleScoped(){ return !state.bibleScope || state.bibleScope.type !== 'all'; }
function bibleScopeLabel(){
  var s = state.bibleScope;
  if(!s || s.type === 'all') return 'Whole Bible';
  if(s.type === 'ot') return 'Old Testament';
  if(s.type === 'nt') return 'New Testament';
  return s.abbrev || 'Book';
}
function bibleScopeParam(){
  var s = state.bibleScope;
  if(!s || s.type === 'all') return 'all';
  if(s.type === 'book') return String(s.num);
  return s.type;
}
function renderBibleTab(){
  var scopeRow = '<div class="scope-row">'
    + '<button class="scope-pill' + (bibleScoped() ? ' active' : '') + '" onclick="openScopePicker()">' + esc(bibleScopeLabel()) + '</button>'
    + (bibleScoped() ? '<button class="scope-clear" onclick="clearBibleScope()">&times;</button>' : '')
    + '<span class="scope-translation">' + esc(currentTranslation()) + ' · set on desktop</span>'
    + '</div>';
  var html = '<div class="sticky-head">'
    + '<div class="searchbar">'
    + '<div class="searchbox bible"><span>' + ICON_SEARCH + '</span><input id="bibleInput" placeholder="John 3:16, or &quot;faith&quot;…" value="' + esc(state.bibleQuery) + '" onkeydown="if(event.key===\\'Enter\\')runBibleSearch()"/></div>'
    + '</div>'
    + scopeRow
    + '<div class="livebar-slot" id="livebar-bible">' + liveBarHtml() + '</div>'
    + '</div>'
    + '<div id="bibleBody">' + bibleBodyHtml() + '</div>';

  var phone = $('view-bible');
  if(phone) phone.innerHTML = html;

  var list = $('tabletList');
  if(list && state.tab === 'bible'){
    list.innerHTML = '<h2>Bible</h2>'
      + transportInlineHtml()
      + '<div style="display:flex;margin-bottom:10px"><div class="searchbox bible"><span>' + ICON_SEARCH + '</span><input id="bibleInputT" placeholder="John 3:16, or &quot;faith&quot;…" value="' + esc(state.bibleQuery) + '" onkeydown="if(event.key===\\'Enter\\')runBibleSearch(true)"/></div></div>'
      + scopeRow
      + '<div class="livebar-slot" id="livebar-bibleT" style="margin-bottom:12px">' + liveBarHtml() + '</div>'
      + '<div class="scroll" id="bibleBodyT">' + bibleBodyHtml() + '</div>';
    list.dataset.viewKey = 'bible';
    restoreTabletScroll('bible');
  }
  renderTabletPreview();
}
function openScopePicker(){
  var html = '<div class="scope-options">'
    + '<button class="scope-opt' + (!bibleScoped() ? ' active' : '') + '" onclick="pickScope(\\'all\\')">Whole Bible</button>'
    + '<button class="scope-opt' + (state.bibleScope && state.bibleScope.type==='ot' ? ' active' : '') + '" onclick="pickScope(\\'ot\\')">Old Testament</button>'
    + '<button class="scope-opt' + (state.bibleScope && state.bibleScope.type==='nt' ? ' active' : '') + '" onclick="pickScope(\\'nt\\')">New Testament</button>'
    + '</div><div class="book-grid" style="margin-top:12px">';
  for(var i=0;i<state.bibleBooks.length;i++){
    var b = state.bibleBooks[i];
    html += '<button class="book-chip" onclick="pickScope(' + b.num + ')">' + esc(b.abbrev) + '</button>';
  }
  html += '</div>';
  openGenericSheet('Search in…', html);
}
function pickScope(v){
  if(v === 'all') state.bibleScope = { type: 'all' };
  else if(v === 'ot') state.bibleScope = { type: 'ot' };
  else if(v === 'nt') state.bibleScope = { type: 'nt' };
  else {
    var b = state.bibleBooks.find(function(x){ return x.num === v; });
    state.bibleScope = { type: 'book', num: v, abbrev: b ? b.abbrev : String(v) };
  }
  closeSheet();
  renderBibleTab();
  if(state.bibleQuery) runBibleSearch();
}
function clearBibleScope(){
  state.bibleScope = { type: 'all' };
  renderBibleTab();
  if(state.bibleQuery) runBibleSearch();
}
function bibleBodyHtml(){
  if(state.bibleView === 'results') return bibleResultsHtml();
  if(state.bibleView === 'chapters') return bibleChapterGridHtml();
  if(state.bibleView === 'verses') return bibleVerseListHtml();
  return bibleBookGridHtml();
}
function bibleBookGridHtml(){
  var ot = state.bibleBooks.filter(function(b){ return b.num <= 39; });
  var nt = state.bibleBooks.filter(function(b){ return b.num > 39; });
  function grid(list){
    var h = '<div class="book-grid">';
    for(var i=0;i<list.length;i++){
      h += '<button class="book-chip" onclick="pickBook(' + list[i].num + ')">' + esc(list[i].abbrev) + '</button>';
    }
    return h + '</div>';
  }
  if(state.bibleBooks.length === 0) return libFailed('bible') ? libErrorHtml('bible') : '<div class="empty">Loading books…</div>';
  return '<div class="testament-label">OLD TESTAMENT</div>' + grid(ot) + '<div class="testament-label">NEW TESTAMENT</div>' + grid(nt);
}
function pickBook(num){
  state.bibleBook = state.bibleBooks.find(function(b){ return b.num === num; });
  state.bibleView = 'chapters';
  renderBibleTab();
}
function bibleChapterGridHtml(){
  var b = state.bibleBook;
  if(!b) return '';
  var h = '<div class="chapter-header"><button class="backbtn" onclick="backToBooks()">' + ICON_CHEVRON_LEFT + '</button><span class="chapter-title">' + esc(b.name) + '</span></div>'
    + '<div class="chapter-grid">';
  for(var c=1;c<=b.chapters;c++){
    h += '<button class="chapter-chip" onclick="pickChapter(' + c + ')">' + c + '</button>';
  }
  return h + '</div>';
}
function backToBooks(){ state.bibleView = 'grid'; state.bibleBook = null; renderBibleTab(); }
function pickChapter(c){
  state.bibleChapterNum = c;
  state.bibleChapter = null;
  state.bibleView = 'verses';
  renderBibleTab();
  var b = state.bibleBook;
  getJSON('/api/bible/chapter?book=' + b.num + '&chapter=' + c).then(function(data){
    if(state.bibleChapterNum !== c) return;
    state.bibleChapter = data;
    if(state.bibleView === 'verses') renderBibleTab();
  }).catch(function(){
    // said with Try again, not "Loading…" for ever
    if(state.bibleChapterNum !== c || state.bibleBook !== b) return;
    state.bibleChapter = { failed: true };
    if(state.bibleView === 'verses') renderBibleTab();
  });
}
function bibleVerseListHtml(){
  var b = state.bibleBook;
  var h = '<div class="chapter-header"><button class="backbtn" onclick="backToChapters()">' + ICON_CHEVRON_LEFT + '</button><span class="chapter-title">' + esc(b.name) + ' ' + state.bibleChapterNum + '</span></div>';
  var ch = state.bibleChapter;
  if(ch && (ch.failed || ch.error)) return h + '<div class="empty">Couldn’t load this from BORN.<div style="margin-top:12px"><button class="retrybtn" onclick="pickChapter(' + state.bibleChapterNum + ')">Try again</button></div></div>';
  if(!ch) return h + '<div class="empty">Loading…</div>';
  h += '<div class="verse-list">';
  for(var i=0;i<ch.verses.length;i++){
    var v = ch.verses[i];
    h += '<button class="verse-row" onclick="selectVerse(' + v.verse + ')"><span class="verse-num">' + v.verse + '</span><span class="verse-text">' + esc(v.text) + '</span></button>';
  }
  return h + '</div>';
}
function backToChapters(){ state.bibleView = 'chapters'; state.bibleChapter = null; renderBibleTab(); }
function bookNameFor(num){
  var b = state.bibleBooks.find(function(x){ return x.num === num; });
  return b ? b.name : '';
}
/** The one place every entry path (browse, reference lookup, keyword hit)
 *  converges: the WHOLE chapter, not an isolated verse, so the song leader
 *  — sorry, the reader — can see what comes before and after. Every verse
 *  is tappable to project immediately, same as the queue's own slide list. */
function openChapterContext(bookNum, chapterNum, focusVerses){
  var trans = currentTranslation();
  getJSON('/api/bible/chapter?book=' + bookNum + '&chapter=' + chapterNum).then(function(ch){
    if(!ch || ch.error || !ch.verses) throw new Error('no chapter');
    var bookName = bookNameFor(bookNum);
    var slides = ch.verses.map(function(v){ return { label: 'Verse ' + v.verse, text: v.text, verseNum: v.verse }; });
    var verseRefs = ch.verses.map(function(v){ return bookName + ' ' + chapterNum + ':' + v.verse; });
    var idx = ch.verses.findIndex(function(v){ return focusVerses.indexOf(v.verse) !== -1; });
    var primary = idx >= 0 ? idx : 0;
    state.selected = {
      kind: 'bible',
      title: bookName + ' ' + chapterNum,
      meta: trans,
      slides: slides,
      focusVerses: focusVerses,
      focusIndex: primary,
      payload: { reference: verseRefs[primary], translation: trans, verseRefs: verseRefs }
    };
    openPreview();
  }).catch(function(){ toast('Couldn’t load this from BORN. Try again.', true); });
}
function selectVerse(v){
  var b = state.bibleBook;
  openChapterContext(b.num, state.bibleChapterNum, [v]);
}
var bibleSearchSeq = 0;
function runBibleSearch(tablet){
  var q = ((tablet ? $('bibleInputT') : $('bibleInput')) || {}).value || '';
  q = q.trim();
  if(!q){ state.bibleView = 'grid'; renderBibleTab(); return; }
  state.bibleQuery = q;
  state.bibleView = 'results';
  renderBibleTab();
  var seq = ++bibleSearchSeq;
  getJSON('/api/search/bible?q=' + encodeURIComponent(q) + '&scope=' + encodeURIComponent(bibleScopeParam())).then(function(data){
    if(seq !== bibleSearchSeq) return; // a newer search already won
    state.bibleResults = data;
    if(state.bibleView === 'results') renderBibleTab();
  }).catch(function(){
    if(seq !== bibleSearchSeq) return;
    state.bibleResults = { kind: 'error', message: SEARCH_LOST };
    if(state.bibleView === 'results') renderBibleTab();
  });
}
function bibleResultsHtml(){
  var data = state.bibleResults;
  if(!data) return '<div class="empty">Searching…</div>';
  if(data.kind === 'error') return '<div class="empty">' + esc(data.message) + '</div>';
  var backRow = '<div class="chapter-header"><button class="backbtn" onclick="clearBibleSearch()">' + ICON_CHEVRON_LEFT + '</button><span class="chapter-title">Results</span></div>';
  if(data.kind === 'passage'){
    var p = data.passage;
    var text = p.verses.map(function(v){ return v.verse + ' ' + v.text; }).join('  ');
    window._passage = p;
    return backRow + '<div class="results"><button class="ritem" onclick="selectPassage()">'
      + '<div class="rtitle">' + esc(p.reference) + ' · ' + esc(p.translation) + '</div>'
      + '<div class="rsnippet">' + esc(text).slice(0,200) + '</div></button></div>';
  }
  var hits = data.hits || [];
  window._bibleHits = hits;
  if(hits.length === 0) return backRow + '<div class="empty">No matches.</div>';
  var q = state.bibleQuery || '';
  // 200 == MAX_REMOTE_RESULTS (src/shared/searchLimits.ts) — the server already
  // truncates there, so hitting it here means "at least this many," not exact.
  var countLabel = (hits.length >= 200 ? hits.length + '+' : hits.length) + ' RESULT' + (hits.length === 1 ? '' : 'S');
  var html = backRow + '<div class="section-label">' + countLabel + (bibleScoped() ? ' IN ' + esc(bibleScopeLabel()).toUpperCase() : '') + '</div><div class="results">';
  for(var i=0;i<hits.length;i++){
    var h = hits[i];
    html += '<button class="ritem" onclick="selectBibleHit(' + i + ')">'
      + '<div class="rtitle">' + esc(h.reference) + ' · ' + esc(h.translation) + '</div>'
      + '<div class="rsnippet">' + hlText(h.text.slice(0,160), q) + '</div></button>';
  }
  return html + '</div>';
}
function clearBibleSearch(){ state.bibleQuery = ''; state.bibleView = 'grid'; renderBibleTab(); }
function selectPassage(){
  var p = window._passage;
  var focus = [];
  if(p.verseStart != null){
    for(var i=p.verseStart;i<=p.verseEnd;i++) focus.push(i);
  }
  openChapterContext(p.bookNum, p.chapter, focus);
}
function selectBibleHit(i){
  var h = window._bibleHits[i];
  openChapterContext(h.bookNum, h.chapter, [h.verse]);
}

/* ── Songs tab ─────────────────────────────────────────────────────── */
var songsSearchTimer = null;
var songsSearchSeq = 0;
function loadSongs(){
  // The full library, loaded once — Browse and the A-Z strip work off this,
  // no cap, no re-fetch per keystroke.
  libLoad('songs', '/api/search/songs?q=', function(rows){ state.songsAll = rows || []; if(state.tab === 'songs') renderSongsBody(); });
  loadRecentSongs();
}
/* The recent songs: a read that fails says so with Try again, instead of leaving the list out without a word. */
function loadRecentSongs(){
  state.songsRecentFailed = false;
  getJSONT('/api/songs/recent', 12000).then(function(rows){ state.songsRecent = rows || []; if(state.tab === 'songs') renderSongsBody(); }, function(){
    state.songsRecentFailed = true;
    if(state.tab === 'songs') renderSongsBody();
  });
}
function retryRecentSongs(){ loadRecentSongs(); renderSongsBody(); }
function renderSongsTab(){
  var html = '<div class="sticky-head">'
    + '<div class="searchbar">'
    + '<div class="searchbox"><span>' + ICON_SEARCH + '</span><input id="songInput" placeholder="Search titles &amp; lyrics…" value="' + esc(state.songsQuery) + '" oninput="filterSongs(this.value)"/></div>'
    + '</div>'
    + '<div class="livebar-slot" id="livebar-songs">' + liveBarHtml() + '</div>'
    + '</div>'
    + '<div id="songsBody" class="songs-body">' + songsBodyHtml() + '</div>';

  var phone = $('view-songs');
  if(phone) phone.innerHTML = html;

  var list = $('tabletList');
  if(list && state.tab === 'songs'){
    list.innerHTML = '<h2>Songs</h2>'
      + transportInlineHtml()
      + '<div style="display:flex;margin-bottom:10px"><div class="searchbox"><span>' + ICON_SEARCH + '</span><input id="songInputT" placeholder="Search titles &amp; lyrics…" value="' + esc(state.songsQuery) + '" oninput="filterSongs(this.value,true)"/></div></div>'
      + '<div class="livebar-slot" id="livebar-songsT" style="margin-bottom:12px">' + liveBarHtml() + '</div>'
      + '<div id="songsBodyT" class="songs-body songs-body--tablet">' + songsBodyHtml() + '</div>';
    list.dataset.viewKey = 'songs';
    restoreTabletScroll('songs');
  }
  renderTabletPreview();
}
function renderSongsBody(){
  var ids = ['songsBody','songsBodyT'];
  ids.forEach(function(id){ var el = $(id); if(el) el.innerHTML = songsBodyHtml(); });
}
function filterSongs(v){
  state.songsQuery = v;
  var q = v.trim();
  if(songsSearchTimer) clearTimeout(songsSearchTimer);
  if(q.length < 2){
    state.songsResults = null;
    renderSongsBody();
    return;
  }
  // Server-side search — the same title+lyrics FTS the desktop app uses, not
  // a client-side title-only substring filter over whatever's cached, so a
  // half-remembered lyric line finds the song here too.
  var seq = ++songsSearchSeq;
  songsSearchTimer = setTimeout(function(){
    getJSON('/api/search/songs?q=' + encodeURIComponent(q)).then(function(rows){
      if(seq !== songsSearchSeq) return; // a newer keystroke already won
      state.songsResults = rows || [];
      renderSongsBody();
    }).catch(function(){
      // said, as the sermon and Bible searches do, not "Searching…" for ever
      if(seq !== songsSearchSeq) return;
      ['songsBody','songsBodyT'].forEach(function(id){ var el = $(id); if(el) el.innerHTML = '<div class="empty">' + esc(SEARCH_LOST) + '</div>'; });
    });
  }, 200);
  renderSongsBody(); // show the "keep typing" / stale state immediately
}
function clearRecentSongs(){
  cmd('clear-recent-songs').then(function(){
    state.songsRecent = [];
    renderSongsBody();
  });
}
/** First occurrence of 'q' in 'text', wrapped in <mark>, everything escaped. */
function hlText(text, q){
  text = text || '';
  if(!q) return esc(text);
  var idx = text.toLowerCase().indexOf(q.toLowerCase());
  if(idx === -1) return esc(text);
  return esc(text.slice(0, idx)) + '<mark>' + esc(text.slice(idx, idx + q.length)) + '</mark>' + esc(text.slice(idx + q.length));
}
function songRowHtml(s, q){
  var html = '<button class="song-row" onclick="selectSongById(' + s.id + ')">' + (q ? hlText(s.title, q) : esc(s.title));
  if(s.source === 'import') html += ' <span style="opacity:.6;font-size:12px;font-weight:700;letter-spacing:.03em">IMPORTED</span>';
  if(q && s.matchedInTitle === false && s.matchSlide){
    html += '<div style="margin-top:4px;font-size:12.5px;color:var(--text2);font-style:italic">“' + hlText(s.matchSlide.text, q) + '”</div>'
      + '<div style="margin-top:2px;font-size:12px;color:var(--text3)">Matched in lyrics' + (s.matchSlide.label ? ' — ' + esc(s.matchSlide.label) : '') + '</div>';
  }
  html += '</button>';
  return html;
}
function azStripHtml(list){
  var present = {};
  for(var i=0;i<list.length;i++){
    var ch = /[A-Za-z]/.test((list[i].title||'')[0] || '') ? list[i].title[0].toUpperCase() : '#';
    present[ch] = true;
  }
  var letters = ['#'].concat('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
  var html = '<div class="azstrip">';
  for(var j=0;j<letters.length;j++){
    var l = letters[j];
    html += present[l]
      ? '<button onclick="jumpToLetter(this,\\'' + l + '\\')">' + l + '</button>'
      : '<button disabled>' + l + '</button>';
  }
  html += '</div>';
  return html;
}
function songsBodyHtml(){
  var q = (state.songsQuery || '').trim();
  if(q.length > 0 && q.length < 2){
    return '<div class="section-label">SEARCH</div><div class="empty">Keep typing — search needs at least 2 letters.</div>';
  }

  if(q.length >= 2){
    if(state.songsResults === null) return '<div class="section-label">SEARCHING…</div>';
    var results = state.songsResults;
    var html = '<div class="section-label">' + results.length + ' RESULT' + (results.length === 1 ? '' : 'S') + '</div>';
    if(results.length === 0){ html += '<div class="empty">No songs found.</div>'; return html; }
    html += '<div class="songlist">';
    for(var i=0;i<results.length;i++) html += songRowHtml(results[i], q);
    html += '</div>';
    return html;
  }

  // No query: Recent shortlist, then the full A-Z library — no cap, so every
  // song in a 1,000+ song library is actually reachable by scrolling.
  var recent = state.songsRecent;
  var all = state.songsAll;
  var html = '';
  if(recent.length > 0){
    html += '<div class="recent-head">' + ICON_CLOCK + '<span>RECENTLY PLAYED</span><button class="recent-clear" onclick="clearRecentSongs()">Clear</button></div><div class="recent-list">';
    for(var r=0;r<recent.length;r++){
      html += '<button class="recent-item" onclick="selectSongById(' + recent[r].id + ')"><span>' + esc(recent[r].title) + '</span></button>';
    }
    html += '</div>';
  } else if(state.songsRecentFailed){
    html += '<div class="recent-head">' + ICON_CLOCK + '<span>RECENTLY PLAYED</span></div>'
      + '<div class="empty">Couldn’t load this from BORN.<div style="margin-top:12px"><button class="retrybtn" onclick="retryRecentSongs()">Try again</button></div></div>';
  }
  html += '<div class="section-label">ALL SONGS' + (all.length ? ' · ' + all.length : '') + '</div>';
  if(all.length === 0){ html += libFailed('songs') ? libErrorHtml('songs') : (libLoaded.songs && libLoaded.songs.state === 'loading') ? '<div class="empty">Loading…</div>' : '<div class="empty">No songs found.</div>'; return html; }
  html += azStripHtml(all);
  html += '<div class="songlist">';
  var lastLetter = '';
  for(var j=0;j<all.length;j++){
    var s = all[j];
    var letter = /[A-Za-z]/.test(s.title[0] || '') ? s.title[0].toUpperCase() : '#';
    if(letter !== lastLetter){
      html += '<div class="song-letter" data-letter="' + letter + '">' + letter + '</div>';
      lastLetter = letter;
    }
    html += songRowHtml(s, null);
  }
  html += '</div>';
  return html;
}
function jumpToLetter(btn, letter){
  var container = btn.closest('.songs-body');
  if(!container) return;
  var target = container.querySelector('[data-letter="' + letter + '"]');
  if(target) target.scrollIntoView({ block: 'start' });
}
function afterProjectFromSheet(){
  toast('Projecting…');
  closeSheet();
  state.selected = null;
  state.detailIndex = null;
  state.detailId = null;
  // Fetch the just-updated on-screen state before switching to the Queue
  // tab, so it never briefly renders "Nothing on screen yet" right after
  // the operator's own tap projected something.
  pollUntilOnScreen(function(){ setTab('queue'); });
}
function projectPreviewSlide(i){
  var item = state.selected;
  if(!item) return;
  if(item.kind === 'song'){
    cmd('project-song', { songId: item.payload.songId, slide: i }).then(afterProjectFromSheet);
  } else if(item.kind === 'bible' && item.payload && item.payload.verseRefs){
    cmd('project-bible', { reference: item.payload.verseRefs[i], translation: item.payload.translation }).then(afterProjectFromSheet);
  } else if(item.kind === 'sermon' && item.payload && item.payload.quote){
    cmd('project-sermon', { quote: item.payload.quote, query: item.payload.query, slide: i }).then(afterProjectFromSheet);
  }
}
function selectSongById(id){
  getJSON('/api/song/' + id).then(function(s){
    if(!s) return;
    var slides = (s.slides || []).map(function(sl){ return { text: sl.text, label: sl.label || '' }; });
    state.selected = {
      kind: 'song',
      title: s.title,
      songKey: s.songKey,
      meta: [s.author, s.songKey ? ('Key of ' + s.songKey) : null].filter(Boolean).join(' · '),
      slides: slides,
      payload: { songId: s.id }
    };
    openPreview();
  }).catch(function(){ toast('Couldn’t open that song from BORN. Try again.', true); });
}

/* ── Key picker (song leader can fix a key from the remote, live or ahead
   of time) — same 12-root × major/minor grid the desktop popover uses,
   presented as a sheet since the remote has no inline-popover real estate. */
var KEY_MAJORS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
var KEY_MINORS = KEY_MAJORS.map(function(k){ return k + 'm'; });
function keyChipHtml(k, current){
  // Single-quoted JS arg inside the double-quoted onclick attribute — same
  // escaping pattern jumpToLetter() already uses; JSON.stringify would wrap
  // in double quotes and collide with the attribute's own quoting.
  return '<button class="key-chip' + (k === current ? ' active' : '') + '" onclick="setSongKey(\\'' + k + '\\')">' + esc(k) + '</button>';
}
function renderKeyPickerSheet(){
  var item = state.selected;
  if(!item || item.kind !== 'song') return;
  var current = item.songKey;
  var recent = state.recentKeys || [];
  var html = '';
  if(recent.length){
    html += '<div class="key-picker-label">RECENTLY USED</div><div class="key-grid">'
      + recent.map(function(k){ return keyChipHtml(k, current); }).join('') + '</div>';
  }
  html += '<div class="key-picker-label">MAJOR</div><div class="key-grid">'
    + KEY_MAJORS.map(function(k){ return keyChipHtml(k, current); }).join('') + '</div>';
  html += '<div class="key-picker-label">MINOR</div><div class="key-grid">'
    + KEY_MINORS.map(function(k){ return keyChipHtml(k, current); }).join('') + '</div>';
  html += '<button class="key-clear" onclick="setSongKey(null)">No key</button>';
  openGenericSheet('Set key', html);
}
function openKeyPickerSheet(){
  var item = state.selected;
  if(!item || item.kind !== 'song') return;
  // Fetch fresh each time rather than trusting a possibly-stale cache —
  // this sheet is opened rarely enough that one extra round trip is free.
  getJSON('/api/songs/recent-keys').then(function(k){
    state.recentKeys = k || [];
    renderKeyPickerSheet();
  }).catch(function(){
    openGenericSheet('Set key', '<div id="keyPickerBody">Loading…</div>');
    sheetLoadFailed('keyPickerBody', openKeyPickerSheet);
  });
}
function setSongKey(key){
  var item = state.selected;
  if(!item || item.kind !== 'song') return;
  var songId = item.payload.songId;
  cmd('update-song-key', { songId: songId, key: key }).then(function(){
    return getJSON('/api/song/' + songId);
  }).then(function(s){
    if(!s) { closeSheet(); return; }
    item.songKey = s.songKey;
    item.meta = [s.author, s.songKey ? ('Key of ' + s.songKey) : null].filter(Boolean).join(' · ');
    // On tablet the key picker is its own overlay on top of the persistent
    // side pane, not the pane itself — close it explicitly (openPreview()'s
    // tablet branch only re-renders the pane, it was never the thing
    // holding the picker open) before rebuilding the preview underneath.
    closeSheet();
    openPreview();
  });
}

/* ── Shared preview (sheet on phone, side pane on tablet) ─────────── */
function previewInnerHtml(item){
  var bodyHtml;
  // Only a song sets .slides — sermon/bible previews use .full/.html.
  // Every slide carries a real label now (Verse 2, Verse 3… not just the
  // first one), and tapping a slide projects it immediately instead of
  // being a static read-only list — the same "one tap = live" rule the
  // desktop app's own slide cards already follow.
  var isSlidesItem = item.slides && item.slides.length > 0;
  var focusVerses = item.focusVerses || [];
  if(isSlidesItem){
    bodyHtml = '';
    if(item.slides.length > 1){
      bodyHtml += '<div class="jumpchips">';
      for(var c=0;c<item.slides.length;c++){
        var chipFocus = item.kind === 'bible' && focusVerses.indexOf(item.slides[c].verseNum) !== -1;
        bodyHtml += '<button class="' + (chipFocus ? 'is-focus' : '') + '" onclick="projectPreviewSlide(' + c + ')">' + esc(item.slides[c].label || ('Slide ' + (c + 1))) + '</button>';
      }
      bodyHtml += '</div>';
    }
    bodyHtml += '<div class="slide-list">';
    for(var s=0;s<item.slides.length;s++){
      var sl = item.slides[s];
      var rowFocus = item.kind === 'bible' && focusVerses.indexOf(sl.verseNum) !== -1;
      bodyHtml += '<button class="slide-row' + (rowFocus ? ' focus' : '') + '" data-idx="' + s + '" onclick="projectPreviewSlide(' + s + ')">'
        + (sl.label ? '<div class="slide-label">' + esc(sl.label) + '</div>' : '')
        + '<div class="slide-text">' + esc(sl.text) + '</div></button>';
    }
    bodyHtml += '</div>';
  } else if(item.html){
    bodyHtml = '<div class="sheet-text">' + item.html + '</div>';
  } else {
    bodyHtml = '<div class="sheet-text">' + esc(item.full || 'Tap Project to put this on screen.') + '</div>';
  }
  var hint = (isSlidesItem && item.slides.length > 1)
    ? 'Tap any verse to put it on screen instantly'
    : 'Nothing goes on screen until you tap Project';
  var keyEditHtml = item.kind === 'song'
    ? '<button class="key-edit-btn" onclick="openKeyPickerSheet()">' + (item.songKey ? 'Change key' : '+ Add key') + '</button>'
    : '';
  return '<div class="sheet-title">' + esc(item.title) + '</div>'
    + (item.meta ? '<div class="sheet-meta ' + item.kind + '">' + esc(item.meta) + '</div>' : '')
    + keyEditHtml
    + bodyHtml
    + '<div class="sheet-footer">'
    + '<div class="sheet-actions">'
    + '<button class="btn-queue" onclick="sheetAction(\\'queue\\')">' + ICON_PLUS + ' + Queue</button>'
    + '<button class="btn-project" onclick="sheetAction(\\'project\\')">Project ▸</button>'
    + '</div>'
    + '<button class="btn-draft" onclick="sheetAction(\\'draft\\')" title="Build up your own list privately, then send it all at once">'
    + ICON_PLUS + ' Add to My list</button>'
    + '<div class="sheet-hint">' + hint + '</div>'
    + '</div>';
}
function isTabletLayout(){
  // Must match the @media breakpoint above (768px) exactly, or the CSS layout
  // and this JS-side branch (which decides sheet-vs-side-pane behavior) can
  // disagree at some widths.
  return window.matchMedia('(min-width: 768px)').matches;
}
/** Jump straight to the verse/slide the operator actually asked for,
 *  instead of always opening scrolled to the top of a whole chapter. */
function scrollToPreviewFocus(){
  if(!state.selected || state.selected.focusIndex == null) return;
  var idx = state.selected.focusIndex;
  setTimeout(function(){
    var els = document.querySelectorAll('.slide-row[data-idx="' + idx + '"]');
    for(var i=0;i<els.length;i++) els[i].scrollIntoView({ block: 'center' });
  }, 0);
}
function openPreview(){
  state.detailIndex = null;
  renderTabletPreview();
  if(isTabletLayout()){ scrollToPreviewFocus(); return; } // tablet shows the preview in the persistent side pane, not a sheet
  var body = $('sheetBody');
  if(body) body.innerHTML = '<div class="sheet-grip"></div>' + previewInnerHtml(state.selected);
  var overlay = $('sheetOverlay');
  if(overlay) overlay.classList.add('active');
  scrollToPreviewFocus();
}
function closeSheet(){
  var overlay = $('sheetOverlay');
  if(overlay){ overlay.classList.remove('active'); overlay.classList.remove('detail-mode'); }
}
function openGenericSheet(title, innerHtml){
  var body = $('sheetBody');
  if(body) body.innerHTML = '<div class="sheet-grip"></div><div class="sheet-title">' + esc(title) + '</div><div style="display:flex;flex-direction:column;gap:12px">' + innerHtml + '</div>';
  var overlay = $('sheetOverlay');
  if(overlay) overlay.classList.add('active');
}
function sheetAction(which){
  var item = state.selected;
  if(!item) return;
  if(which === 'draft'){
    addToDraft(item);
    toast('Added to my list (' + state.draft.length + ')');
    closeSheet();
    renderTabletPreview();
    return;
  }
  var action =
    item.kind === 'sermon' ? (which === 'queue' ? 'queue-sermon' : 'project-sermon') :
    item.kind === 'bible'  ? (which === 'queue' ? 'queue-bible'  : 'project-bible')  :
                              (which === 'queue' ? 'queue-song'   : 'project-song');
  var payload = item.kind === 'sermon' ? { quote: item.payload.quote, query: item.payload.query } : item.payload;
  // The one-tap "+ Queue" button (as opposed to "My list" → Send, which
  // already tagged correctly) sent nothing identifying who tapped it, so an
  // item added this way — the obvious, everyday way — never carried the
  // "Who's this?" role the phone had picked, and the operator's queue never
  // showed it as anyone's. Tag it here the same way the batch send does.
  if(which === 'queue'){
    var contributor = getContributor();
    if(contributor) payload = Object.assign({}, payload, { contributor: contributor });
  }
  cmd(action, payload).then(function(){
    if(which === 'project'){ afterProjectFromSheet(); return; }
    toast('Added to queue');
    closeSheet();
    renderTabletPreview();
  });
}

/* ── Renderer-triggered new/save/open confirmations already gate on the
   remote side (above) — the desktop app applies them without asking again,
   since asking twice (once here, once via a JS confirm() on an unattended
   desktop) would block on nobody being there to click it. ──────────── */

/* ── Add to Home Screen ────────────────────────────────────────────── */
var deferredInstallPrompt = null;
function initA2HS(){
  var already = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var dismissed = false;
  try { dismissed = localStorage.getItem('born-remote-a2hs-dismissed') === '1'; } catch(e){}
  if(already || dismissed) return;

  // iPadOS 13+ Safari reports a desktop-Mac user agent by design, so "iPad"
  // never appears in it — maxTouchPoints is the only reliable way left to
  // tell a real Mac (0) from an iPad pretending to be one (>1).
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();
    deferredInstallPrompt = e;
    showA2HS(false);
  });

  if(isIOS){
    setTimeout(function(){ showA2HS(true); }, 900);
  }
}
// The Home Screen sheet never opens on top of the "Who's this?" prompt: it waits until that is answered or skipped.
var a2hsWaiting = null;
function roleOverlayClosed(){
  if(a2hsWaiting === null) return;
  var isIOS = a2hsWaiting;
  a2hsWaiting = null;
  setTimeout(function(){ showA2HS(isIOS); }, 600);
}
function showA2HS(isIOS){
  var role = $('roleOverlay');
  if(role && role.classList.contains('active')){ a2hsWaiting = isIOS; return; }
  var steps = $('a2hsSteps');
  var primary = $('a2hsPrimary');
  if(isIOS){
    steps.innerHTML = ''
      + '<div class="a2hs-step"><div class="a2hs-num">1</div><div class="a2hs-step-text">Tap ' + ICON_SHARE + ' Share</div></div>'
      + '<div class="a2hs-step"><div class="a2hs-num">2</div><div class="a2hs-step-text">Choose “Add to Home Screen”</div></div>';
    primary.textContent = 'Got it';
    primary.onclick = function(){ dismissA2HS(); };
  } else {
    steps.innerHTML = '<div class="a2hs-step"><div class="a2hs-step-text">Installs like an app — opens straight to the remote next time, no browser bar.</div></div>';
    primary.textContent = 'Install';
    primary.onclick = function(){
      $('a2hsOverlay').classList.remove('active');
      if(deferredInstallPrompt){ deferredInstallPrompt.prompt(); deferredInstallPrompt = null; }
      try { localStorage.setItem('born-remote-a2hs-dismissed', '1'); } catch(e){}
    };
  }
  $('a2hsOverlay').classList.add('active');
}
function dismissA2HS(){
  $('a2hsOverlay').classList.remove('active');
  try { localStorage.setItem('born-remote-a2hs-dismissed', '1'); } catch(e){}
}
document.addEventListener('DOMContentLoaded', function(){ on($('a2hsSkip'), 'click', dismissA2HS); });
`
  .replace(/ICON_QUEUE/g, JSON.stringify(ICON.queue))
  .replace(/ICON_SEARCH/g, JSON.stringify(ICON.search))
  .replace(/ICON_CLOCK/g, JSON.stringify(ICON.clock))
  .replace(/ICON_CHEVRON_LEFT/g, JSON.stringify(ICON.chevronLeft))
  .replace(/ICON_CHEVRON_RIGHT/g, JSON.stringify(ICON.chevronRight))
  .replace(/ICON_FOLDER/g, JSON.stringify(ICON.folder))
  .replace(/ICON_SAVE/g, JSON.stringify(ICON.save))
  .replace(/ICON_PLUS/g, JSON.stringify(ICON.plus))
  .replace(/ICON_SHARE/g, JSON.stringify(ICON.share))
  .replace(/ICON_CALENDAR/g, JSON.stringify(ICON.calendar))
  .replace(/ICON_BOOK/g, JSON.stringify(ICON.book))
  .replace(/ICON_TRASH/g, JSON.stringify(ICON.trash))
  .replace(/ICON_CHEVRON_UP/g, JSON.stringify(ICON.chevronUp))
  .replace(/ICON_CHEVRON_DOWN/g, JSON.stringify(ICON.chevronDown))
  .replace(/ICON_PENCIL/g, JSON.stringify(ICON.pencil))
  .replace(/ICON_CHECK/g, JSON.stringify(ICON.check))
