# Kharcha: expense tracker for Indian bank statements

Upload a bank statement and see where the money went, sorted into categories. Stage 1 is the **guest experience**: everything runs in the browser and no file is uploaded anywhere.

**Live:** https://kharcha-hisaab.vercel.app

Full feature guide for this stage: **[docs/STAGE-1.md](docs/STAGE-1.md)**.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # parser and categoriser tests
npm run build    # static site in dist/
```

Pushing to `main` deploys to https://kharcha-hisaab.vercel.app automatically.

## What it reads

| Format | How |
|---|---|
| CSV, XLS, XLSX, ODS | Finds the header row under the bank's preamble, maps columns (Narration, Withdrawal Amt., Deposit Amt., Dr/Cr, Balance…). Unknown layouts open a column mapper, and the layout is remembered. |
| PDF | Rebuilds text lines with pdf.js, reads date, narration and amounts per line, and uses the running balance to tell debits from credits. Password-protected PDFs ask for the password. |
| Scanned PDF | OCR in the browser with Tesseract.js. The English model (about 10 MB) downloads once from a CDN; the statement itself stays local. |
| OFX / QFX | Parsed directly. |

## Categories

Keyword rules for Indian merchants and narrations (UPI, NEFT, IMPS, ACH, POS, ATW…) are in `src/lib/categorize.ts`. When a user changes a category, it applies to the same merchant, and future imports follow it (`src/state/store.tsx`).

## Where guest data lives

- Transactions: `sessionStorage`. They survive a refresh and are cleared when the tab closes.
- Learned categories, remembered column layouts and theme: `localStorage`. These hold no amounts.

## Layout

```
src/lib/parse/     dates, amounts, table (CSV/Excel), lines (PDF/OCR), pdf, ofx
src/lib/           categories, categorize, merchant, format, sample, storage
src/state/         store (transactions, imports, learning)
src/components/    Landing, Dashboard, Charts, TransactionList, Importer, ColumnMapper, CategoryPicker
```

## Next stage

Optional sign-in (Supabase free tier) to keep history across devices.
