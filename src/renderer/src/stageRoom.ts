/** The Next band is a cue, the first lines of what comes next, along the bottom: 14% of the screen height (it was a fifth). */
/** When the stage's current text does not fit its box at its usual smallest size (55% of its start), it is not cut: room is made for that page
 *  only, one step at a time, until it fits. First the Next band gets smaller (its text fitted to the smaller band), then the Next band is hidden,
 *  and only then may the current text go smaller than usual, down to the size that fits but never under 16 px. A page that fits at step 0 is
 *  shown exactly as before. */
export const NEXT_BAND_VH = [14, 11, 8] as const
export const HIDE_NEXT_STEP = NEXT_BAND_VH.length
export const SMALLER_TEXT_STEP = HIDE_NEXT_STEP + 1
/** never under this, at any screen height */
export const STAGE_TEXT_MIN_PX = 16

/** The step after `step` for a page whose current text is `currentCut` and whose Next text is `nextCut` (in a smaller band), or null when this
 *  step is enough (or nothing more can be done). Step 0 only moves on for cut current text, so a page that fits today is never changed. */
export function nextRoomStep(step: number, hasNext: boolean, currentCut: boolean, nextCut: boolean): number | null {
  if (step >= SMALLER_TEXT_STEP) return null
  if (step === 0) {
    if (!currentCut) return null
    return hasNext ? 1 : SMALLER_TEXT_STEP
  }
  if (step < HIDE_NEXT_STEP) {
    if (!currentCut && !nextCut) return null
    return step + 1
  }
  // Next hidden
  return currentCut ? SMALLER_TEXT_STEP : null
}

/** The current text's fit limits at a step: the usual 0.9 rem and 55% of its start, or, at the last step, 16 px. */
export function currentFitLimits(step: number, baseRem: number, rootPx: number): { minRem: number; floorRatio: number } {
  if (step < SMALLER_TEXT_STEP) return { minRem: 0.9, floorRatio: 0.55 }
  const minRem = STAGE_TEXT_MIN_PX / rootPx
  return { minRem, floorRatio: Math.min(0.55, minRem / baseRem) }
}

/** The stage view's start size for the current text, in rem: as large as `largestRem`, except that a song (`widestLineAt100px` given) starts
 *  no larger than the size at which its widest line still fits the box on one line, and never below `usualRem`, the start before the text
 *  could grow. The fit then makes it smaller until the page fits. */
export function stageStartRem(o: { usualRem: number; largestRem: number; rootPx: number; boxWidthPx: number; widestLineAt100px: number | null }): number {
  const largest = Math.max(o.usualRem, o.largestRem)
  if (o.widestLineAt100px == null) return largest
  if (o.widestLineAt100px <= 0) return largest
  // a little room to spare, so a line that measures just under the width does not wrap in the real text
  const oneLineRem = ((o.boxWidthPx * 0.97) / o.widestLineAt100px) * 100 / o.rootPx
  return Math.max(o.usualRem, Math.min(largest, oneLineRem))
}
