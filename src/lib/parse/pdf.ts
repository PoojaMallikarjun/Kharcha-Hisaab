import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { PasswordRequiredError } from './errors'
import { extractPdfLines } from './pdfText'

GlobalWorkerOptions.workerSrc = workerUrl

export async function openPdf(data: ArrayBuffer, password?: string): Promise<PDFDocumentProxy> {
  try {
    return await getDocument({ data: new Uint8Array(data), password }).promise
  } catch (e) {
    const err = e as { name?: string; code?: number }
    if (err?.name === 'PasswordException') throw new PasswordRequiredError(err.code === 2)
    throw e
  }
}

export async function pdfToLines(
  data: ArrayBuffer,
  password: string | undefined,
  onProgress: (msg: string) => void,
): Promise<string[]> {
  const doc = await openPdf(data, password)
  const lines = await extractPdfLines(doc)
  if (lines.join('').replace(/\s/g, '').length > 80) return lines

  // Scanned statement: no text layer. Run OCR in the browser (the model downloads once, the file never leaves the device).
  onProgress('Scanned PDF detected, reading text with OCR…')
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng')
  const out: string[] = []
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      onProgress(`Reading page ${p} of ${doc.numPages} with OCR…`)
      const page = await doc.getPage(p)
      const viewport = page.getViewport({ scale: 2.5 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvas, viewport }).promise
      const { data: res } = await worker.recognize(canvas)
      out.push(...res.text.split('\n'))
    }
  } finally {
    await worker.terminate()
  }
  return out
}
