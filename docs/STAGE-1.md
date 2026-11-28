# Kharcha: Stage 1, guest experience

Stage 1 lets anyone upload Indian bank statements and see their spending, sorted into categories, without signing up. Everything runs in the browser: no statement, password or amount is sent to a server.

- **Status:** complete, deployed at https://kharcha-hisaab.vercel.app
- **Next stage:** optional sign-in to keep history (see [What comes next](#what-comes-next))

---

## Contents

1. [Running the app](#running-the-app)
2. [Supported statements](#supported-statements)
3. [Importing a statement](#importing-a-statement)
4. [Categories](#categories)
5. [Teaching the app: category fixes](#teaching-the-app-category-fixes)
6. [The dashboard](#the-dashboard)
7. [Transactions list](#transactions-list)
8. [Privacy and where data is stored](#privacy-and-where-data-is-stored)
9. [Look and feel](#look-and-feel)
10. [Known limitations](#known-limitations)
11. [Testing](#testing)
12. [Technical overview](#technical-overview)
13. [What comes next](#what-comes-next)

---

## Running the app

Requires Node.js 20 or later.

```sh
npm install
npm run dev       # development server at http://localhost:5173
npm test          # unit tests
npm run build     # production build into dist/
npm run preview   # serve the production build at http://localhost:4173
```

The build is a static site and needs no server or database. It's hosted on Vercel's free plan (`vercel.json` sets the build, asset caching and security headers).

The GitHub repo is connected to Vercel:

- **Push to `main`:** deploys to production at https://kharcha-hisaab.vercel.app within a couple of minutes.
- **Push to any other branch, or open a pull request:** Vercel builds a separate preview URL to check changes before merging.
- **Manual deploy without GitHub:** `npx vercel deploy --prod` from the project folder.

---

## Supported statements

| File type | Extensions | Notes |
|---|---|---|
| Spreadsheet | `.xls`, `.xlsx`, `.xlsm`, `.ods` | The most reliable option. Every Indian bank offers an Excel download in net banking. If a file has several sheets, the one that looks most like a statement is used. |
| CSV / text | `.csv`, `.tsv`, `.txt` | Comma, tab and semicolon separated files are all detected. |
| PDF e-statement | `.pdf` | Text is read line by line. Password-protected PDFs are supported. |
| Scanned PDF | `.pdf` | When a PDF has no text layer, it is read with OCR (English). |
| OFX / QFX | `.ofx`, `.qfx` | Money-software export format. |

### Banks

The parser is designed around the column layouts of **HDFC, ICICI, SBI, Axis and Kotak**. The bank name is detected and shown on the file chip for these and also Yes Bank, IndusInd, IDFC First, Bank of Baroda, PNB, Canara, Union Bank, Federal Bank, AU, RBL, Bank of India and Indian Bank.

Statements from other banks also work when their columns use common names. When they don't, the [column mapper](#unrecognised-layouts-the-column-mapper) asks the user once.

### What the parser understands

- **Bank details above the table.** Indian exports start with 10 to 20 lines of account details. The real header row is found automatically, up to 60 rows down.
- **Column names**, for example:
  - Date: `Date`, `Txn Date`, `Transaction Date`, `Tran Date`. A `Value Date` column is used only if there's no transaction date.
  - Description: `Narration`, `Description`, `Particulars`, `Transaction Remarks`, `Details`
  - Money out / in: `Withdrawal Amt.`, `Deposit Amt.`, `Debit`, `Credit`, `DR`, `CR`
  - A single `Amount` column, with or without a `Dr / Cr` or `Type` column
  - `Balance`, `Closing Balance`, `BAL`
  - `Chq./Ref.No.`, `UTR`, `Reference`
- **Dates:** `01/04/24`, `01-04-2024`, `1 Apr 2024`, `01-APR-24`, `2024-04-01`, dates with a time attached, and Excel date numbers. DD/MM is assumed unless the file can only be MM/DD.
- **Amounts:** Indian grouping (`1,23,456.78`), `₹`/`Rs.`/`INR` prefixes, `Cr`/`Dr` suffixes, brackets and minus signs for negatives.
- **Money in or out:** taken from the debit/credit columns, Dr/Cr markers or the sign. Where none of these exist, the **running balance** decides: if the balance went down, the money went out. This works for both oldest-first and newest-first statements.
- **Wrapped narrations:** a long UPI description that continues on the next row is joined back onto its transaction.
- **Rows that aren't transactions** are skipped: opening and closing balance, brought/carried forward, totals, page headers and footers.

---

## Importing a statement

### Ways to start an import

- Drag and drop a file **anywhere on the page**. A full-screen "Drop to import" overlay appears.
- Click the upload area on the home page, or **Add statement** on the dashboard.
- Pick **several files at once**. They are imported one after another, with progress ("Importing 2 of 3").
- **Try a sample:** loads a made-up HDFC-style statement covering the last three months, so the app can be explored without a real statement. It goes through the same parser as a real upload.

### Progress

While a file is processed, the upload area or dashboard shows the file name and the current step (for example "Reading page 2 of 5 with OCR…"). When it finishes, a message confirms how many transactions were imported.

### Password-protected PDFs

Most Indian e-statements are locked. When one is uploaded:

1. A dialog asks for the PDF password and explains the usual formats (customer ID, or part of the name plus date of birth).
2. A show/hide toggle helps avoid typos.
3. A wrong password shows "That password didn't work. Try again." without closing the dialog.
4. **Skip this file** cancels that file and moves on to the next one.

The password is used only to open the file in the browser. It is never stored or sent anywhere.

### Scanned PDFs (OCR)

If a PDF has no selectable text, the app reads each page with OCR. The first time, the browser downloads the free English OCR model (about 10 MB) from a public CDN. Only the model is downloaded; the statement never leaves the device. OCR takes a few seconds per page.

### Unrecognised layouts: the column mapper

If the app can't confidently identify the columns, it opens **"Help us read this statement"**:

- A dropdown above each column sets what it holds: Date, Description, Money out, Money in, Amount (+/−), Dr/Cr marker, Balance, Reference no., or Skip. Assigned columns are highlighted.
- **Header row** selector, including "No header".
- **Date format:** DD/MM/YY, MM/DD/YY or YYYY-MM-DD.
- **"Spends are shown as positive numbers"** appears when a single Amount column is used, for credit-card style files.
- A **live preview** shows the first transactions and the total found, and updates as columns change.
- The app says what's still missing, for example "Pick a date column to continue".
- **"Remember this layout for future statements"** is on by default. Next time a file with the same header arrives, it imports straight away with no questions.

### Duplicates

Importing the same statement twice, or two statements with overlapping dates, doesn't double-count. A transaction with the same date, amount, description and balance as an existing one is skipped. The confirmation message says how many were already there.

### Removing a statement

Each imported file appears as a chip under the dashboard title, showing the bank, file name and transaction count. The **×** on a chip removes that statement's transactions.

### Errors

Errors are explained in plain words, for example:

- No transactions found in a PDF: suggests using the Excel or CSV download instead.
- Unsupported file type: lists the supported ones.
- Empty file.

---

## Categories

There are 21 categories, each with its own colour and icon:

| Category | Examples of what goes here |
|---|---|
| Food & Dining | Swiggy, Zomato, Domino's, Starbucks, Chaayos, restaurants, cafés |
| Groceries | Blinkit, Zepto, Swiggy Instamart, BigBasket, DMart, JioMart, kirana stores |
| Shopping | Amazon, Flipkart, Myntra, Ajio, Nykaa, Croma, Decathlon, IKEA |
| Transport & Fuel | Uber, Ola, Rapido, metro, FASTag, Indian Oil, BPCL, HPCL, parking |
| Travel | IRCTC, MakeMyTrip, Goibibo, IndiGo, Air India, OYO, Airbnb |
| Bills & Recharges | Electricity (BESCOM, MSEDCL, Tata Power…), gas, broadband, Jio, Airtel, DTH, BBPS |
| Subscriptions | Netflix, Prime Video, Hotstar, Spotify, YouTube, Google Play, Apple |
| Entertainment | BookMyShow, PVR, INOX, gaming |
| Health & Fitness | Apollo, PharmEasy, 1mg, hospitals, labs, cult.fit, gyms |
| Education | Byju's, Unacademy, Coursera, Udemy, school and college fees |
| Rent & Housing | Rent, NoBroker, society maintenance, MyGate |
| Loans & EMI | EMIs, Bajaj Finance, home/personal/car loans, BNPL |
| Insurance | LIC, PolicyBazaar, HDFC Life, Star Health, Acko |
| Investments | Zerodha, Groww, Upstox, SIPs, mutual funds, NPS, PPF, FDs |
| Cash Withdrawal | ATM withdrawals (ATW, NWD, EAW) |
| Bank Charges | SMS charges, annual fees, GST on charges, minimum balance penalties |
| Credit Card Bill | CRED, credit card payments |
| Transfers | UPI, IMPS or NEFT to or from people, with no merchant matched |
| Income | Salary, interest, dividends, pension |
| Refunds & Cashback | Refunds, reversals, cashback |
| Other | Anything not matched |

Rules work differently for money out and money in: a refund from Amazon becomes **Refunds & Cashback**, not **Shopping**. More specific rules win, so **Swiggy Instamart** is Groceries while **Swiggy** is Food.

### Merchant names

Bank narrations are turned into readable merchant names:

| Narration | Shown as |
|---|---|
| `UPI-SWIGGY-swiggy@icici-ICIC0000103-412345678901-Payment` | Swiggy |
| `TO TRANSFER-UPI/DR/412345678901/RAHUL KUMAR/YESB/rahul@ybl/Pay--` | Rahul Kumar |
| `POS 416021XXXXXX4821 AMAZON PAY INDIA PRIVATE` | Amazon |
| `ME DC SI 416021XXXXXX4821 NETFLIX COM` | Netflix |
| `ATW-416021XXXXXX4821-S1ANMU01-MUMBAI` | ATM withdrawal |

Reference numbers, IFSC codes, masked card numbers, UPI handles and payment-type words are removed. The full narration is always shown under the merchant name.

---

## Teaching the app: category fixes

A **category fix** is when you change a transaction's category yourself because the app guessed wrong.

1. Click the category pill on any transaction. A searchable list opens, and it works with the keyboard (arrow keys, Enter, Esc).
2. Pick the right category.
3. The app also moves **every other transaction from the same merchant** in the same direction (money out or money in) to that category, unless you set it by hand.
4. A message confirms it, for example "Moved to Shopping, along with 6 other transactions from Zomato. Future ones will be too.", with an **Undo** button.
5. Future imports put that merchant in the chosen category automatically. Those transactions show a small ✨ icon, meaning "category learned from your earlier choice".

Category fixes are kept between visits even though guest transactions aren't, so the app keeps getting better for that browser.

---

## The dashboard

The dashboard appears once at least one statement has been imported.

### Header

- Title with the date range covered and the transaction count.
- **Period** dropdown: *All time* or any month in the data. The cards, category breakdown, transactions and top merchants all follow it.
- **Add statement** button.

### Summary cards

| Card | Shows |
|---|---|
| Money out | Total of all debits in the period |
| Money in | Total of all credits in the period |
| Saved / Overspent | Money in minus money out, plus the savings rate as a percentage of money in |
| Biggest category | The top spending category, its amount and its share of spending |

### Where it went (category breakdown)

- A donut chart of money out by category, with the total in the middle. Hovering a slice shows that category's amount and share.
- A ranked list of the top 8 categories with amount, percentage and a bar. The rest are named below the list.
- **Clicking a category, in the chart or the list, filters the transactions list** to that category. Clicking it again clears the filter.

### Month by month

- Money in and money out bars for each month, covering up to the last 12 months whatever period is selected.
- Average monthly spend in the subtitle.
- Hover for exact amounts. Axis labels use Indian short forms (₹45K, ₹1.2L, ₹1Cr).

### Top merchants

The seven merchants with the most money out in the period, with payment count, total and category icon. ATM withdrawals are left out because they aren't a merchant.

---

## Transactions list

- **Grouped by day** with sticky date headings when sorted by date.
- Each row shows the category icon, merchant name, full narration, category pill (editable) and amount. Money in is green with a `+`.
- **Search** across merchant, narration and category name.
- **All / Out / In** filter.
- **Sort:** newest first, or largest amount first.
- An active category filter appears as a chip that can be cleared.
- The heading shows how many transactions match and their net total.
- The first 60 rows are shown, and **Show more** loads 100 more at a time. On desktop the list scrolls inside its card so the page stays short.
- **Export** downloads the transactions currently shown as `kharcha-transactions.csv` with Date, Merchant, Category, Amount and Description.

---

## Privacy and where data is stored

| Data | Where | How long |
|---|---|---|
| Statement files | Read in memory only | Gone as soon as they're parsed |
| PDF passwords | Memory only, for that file | Never saved |
| Transactions and imported file list | `sessionStorage` | Survive a page refresh; cleared when the tab is closed |
| Category fixes (merchant → category) | `localStorage` | Kept until browser data is cleared. No amounts. |
| Remembered column layouts | `localStorage` | Same. Header names only. |
| Theme (light/dark) | `localStorage` | Same |

- The header shows **"Guest · data stays on this device"**.
- **Clear data** (shown once there's data) removes all statements and transactions after a confirmation. Category fixes are kept.
- The only network request the app makes after loading is the one-time OCR model download, and only for scanned PDFs.
- If browser storage is blocked (for example some private windows), the app still works for the current session.

---

## Look and feel

- **Light and dark themes.** Follows the system setting by default; the moon/sun button switches and remembers the choice. No flash of the wrong theme on load.
- **Responsive** from phones (checked at 390 px width, with no sideways scrolling) to wide desktop screens.
- **Accessible:**
  - Everything works with the keyboard, with visible focus rings.
  - Dialogs trap focus and close with Esc.
  - Controls have labels for screen readers.
  - Motion is reduced when the system asks for it.
- **Indian formatting** throughout: ₹1,23,456.78 grouping and dates like "5 Mar 2026".
- **Fast first load:** the charts, PDF reader, Excel reader and OCR load only when they're needed.

---

## Known limitations

- **Tested on realistic samples, not real statements.** The parser is built and tested against layouts modelled on HDFC, ICICI, SBI and Kotak exports. Real statements from each bank should be checked before a wider release, and some layouts will need adjustments.
- **PDF parsing is less reliable than Excel/CSV.**
  - It expects each transaction line to start with a date and end with its amounts.
  - PDFs with unusual layouts may import incorrectly or not at all; the app then suggests the Excel download.
  - PDFs that have neither a running balance nor Cr/Dr markers fall back to keywords to decide money in or out.
- **Not yet tested end to end in a browser:** unlocking a password-protected PDF and reading a scanned PDF. The code paths exist and the shared parsing is tested, but no real locked or scanned statement has been run through the app yet.
- **OCR** is English only and slow on long statements. Its accuracy depends on scan quality.
- **Dates without a year** (some credit card statements) are not supported.
- **Guest data is lost when the tab is closed.** This is by design for stage 1. Export to CSV to keep a copy.
- **Fixed category list.** Custom categories, renaming and budgets aren't available yet.
- **Category fixes can't be reset from the app** yet; clearing the browser's site data resets them.
- **Money out includes everything that left the account**, including transfers to your own accounts, investments and credit card bill payments. Uploading both a bank statement and the credit card statement it pays will count those spends twice.

---

## Testing

```sh
npm test
```

46 unit tests cover:

- Date parsing in all supported formats, and rejection of invalid dates
- Amount parsing (Indian grouping, Cr/Dr, negatives, currency prefixes)
- Spreadsheet statements in HDFC, SBI and Kotak layouts, including bank details above the table, wrapped narrations, an unsigned amount column with a running balance, and headerless files
- PDF and OCR line parsing in HDFC, SBI and credit-card styles
- A real PDF generated in the test and read back through pdf.js, which checks that text lines are rebuilt correctly
- OFX parsing
- Merchant name cleanup and category rules for common Indian narrations
- The sample statement, end to end

The app has also been checked in a real browser (Chromium, desktop and mobile sizes, light and dark) for the sample import, recategorising with undo, category filtering, the column mapper and layout, with no console errors.

---

## Technical overview

| Part | Choice | Why |
|---|---|---|
| App | React 19 + TypeScript, built with Vite | Fast, static output, free to host |
| Styling | Tailwind CSS v4 with light/dark tokens | Consistent design, small CSS |
| Charts | Recharts | Donut and bar charts |
| Icons / font | Lucide, Inter (self-hosted) | No external font requests |
| CSV | PapaParse | Robust delimiter detection |
| Excel | SheetJS (from the official CDN build) | XLS, XLSX and ODS in the browser |
| PDF | pdf.js | Text extraction and password support |
| OCR | Tesseract.js | Scanned PDFs, in the browser |
| Tests | Vitest | Unit tests for all parsing and categorising logic |

Cost: **₹0**. There is no backend, database or paid API.

### Project layout

```
src/
  lib/
    parse/
      index.ts      picks the parser by file type, detects the bank, applies saved layouts
      table.ts      header detection and column mapping for CSV/Excel, balance-based signs
      lines.ts      PDF/OCR text lines into transactions
      pdf.ts        pdf.js loading, passwords, OCR fallback
      pdfText.ts    rebuilds visual lines from positioned PDF text
      ofx.ts        OFX/QFX
      dates.ts      date formats
      amounts.ts    amount formats
      errors.ts     password and user-facing errors
    categories.ts   the 21 categories, colours and icons
    categorize.ts   keyword rules for Indian merchants and narrations
    merchant.ts     narration into a readable merchant name
    format.ts       ₹ and date formatting
    sample.ts       the sample statement
    storage.ts      safe session/local storage
    types.ts
  state/
    store.tsx       transactions, imports, duplicates, category fixes and undo
  components/
    Landing.tsx         home page and upload area
    Importer.tsx        import queue, drag and drop, password dialog
    ColumnMapper.tsx    column mapping dialog
    Dashboard.tsx       summary cards, filters, top merchants
    Charts.tsx          category donut and monthly chart
    TransactionList.tsx search, filters, sorting, export
    CategoryPicker.tsx  searchable category dropdown
    CategoryIcon.tsx, Toasts.tsx, ui.tsx
```

### Adding a merchant rule

Add the keyword to the right category in `src/lib/categorize.ts`. Put specific names above general ones, because the first match wins. Then add a case to the categories test in `src/lib/parse.test.ts`.

---

## What comes next

**Stage 2: optional sign-in and history** (planned)

- Sign in with email or Google using Supabase's free tier.
- Signed-in users keep their transactions, category fixes and saved layouts across visits and devices.
- Row-level security, so each user can only read their own data.
- Guests keep exactly the stage 1 experience. Signing in is offered only after they've seen their results.
- An option to move the current guest session into the new account.
