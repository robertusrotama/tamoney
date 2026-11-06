/**
 * Fills pages top to bottom with sections of the given heights (`gap` between the sections of a page). A section that
 * no longer fits starts the next page; one taller than a whole page gets a page of its own. A section marked `alone`
 * always has a page to itself. Returns section indexes per page.
 */
export function packPages(heights: number[], room: number, gap: number, alone: boolean[] = []): number[][] {
  const pages: number[][] = [];
  let used = 0;
  let sealed = false; // the last page takes no more sections
  heights.forEach((h, i) => {
    const last = pages[pages.length - 1];
    if (last && !sealed && !alone[i] && used + gap + h <= room) {
      last.push(i);
      used += gap + h;
    } else {
      pages.push([i]);
      used = h;
    }
    sealed = !!alone[i];
  });
  return pages;
}
