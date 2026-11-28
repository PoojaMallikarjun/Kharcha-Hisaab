/** Minimal shape of a pdf.js document, so this runs with both the browser and the Node build. */
interface TextItem {
  str: string
  transform: number[]
  width: number
  height: number
}
export interface PdfDocLike {
  numPages: number
  getPage(n: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }> }>
}

/** Rebuild visual lines from positioned text: group items by baseline, then order left to right. */
export async function extractPdfLines(doc: PdfDocLike): Promise<string[]> {
  const lines: string[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const { items } = await page.getTextContent()
    const texts = (items as TextItem[]).filter((i) => typeof i.str === 'string' && i.str.trim() && i.transform)
    const rows: { y: number; items: TextItem[] }[] = []
    for (const it of texts) {
      const y = it.transform[5]
      const tol = Math.max(2, (it.height || 10) * 0.4)
      const row = rows.find((r) => Math.abs(r.y - y) <= tol)
      if (row) row.items.push(it)
      else rows.push({ y, items: [it] })
    }
    rows.sort((a, b) => b.y - a.y)
    for (const row of rows) {
      row.items.sort((a, b) => a.transform[4] - b.transform[4])
      let line = ''
      let end = -Infinity
      for (const it of row.items) {
        const x = it.transform[4]
        line += line && x - end > 1 ? ' ' + it.str : it.str
        end = x + it.width
      }
      lines.push(line)
    }
  }
  return lines
}
