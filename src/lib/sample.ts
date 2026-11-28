/**
 * A made-up HDFC-style account statement (CSV) covering the last three months, so people can try
 * the app without uploading anything. It goes through the same parser as a real upload.
 */

const SPENDS: [string, number, number][] = [
  // narration, min, max
  ['UPI-SWIGGY-swiggy@icici-ICIC0000103-{ref}-Payment for order', 180, 720],
  ['UPI-ZOMATO LTD-zomato@hdfcbank-HDFC0000001-{ref}-Order', 220, 890],
  ['UPI-BLINKIT-blinkit.payu@hdfcbank-HDFC0000001-{ref}-UPI', 140, 1200],
  ['UPI-ZEPTO MARKETPLACE PRIVATE-zepto@ybl-YESB0YBLUPI-{ref}-Pay', 90, 950],
  ['POS 416021XXXXXX4821 DMART AVENUE SUPERMARTS', 900, 3800],
  ['UPI-UBER INDIA SYSTEMS PVT-uber@axisbank-UTIB0000100-{ref}-Trip', 120, 640],
  ['UPI-RAPIDO-rapido@ybl-YESB0YBLUPI-{ref}-Ride', 45, 210],
  ['POS 416021XXXXXX4821 INDIAN OIL PETROL PUMP', 500, 2500],
  ['POS 416021XXXXXX4821 AMAZON PAY INDIA PRIVATE', 299, 4500],
  ['UPI-FLIPKART INTERNET-flipkart@axisbank-UTIB0000100-{ref}-Order', 499, 6200],
  ['UPI-MYNTRA DESIGNS-myntra@icici-ICIC0000103-{ref}-Payment', 799, 3100],
  ['UPI-APOLLO PHARMACY-apollopharmacy@icici-ICIC0000103-{ref}-UPI', 150, 1400],
  ['UPI-BOOKMYSHOW-bookmyshow@icici-ICIC0000103-{ref}-Tickets', 350, 1200],
  ['UPI-RAMESH KIRANA STORE-q123456789@ybl-YESB0YBLUPI-{ref}-UPI', 60, 600],
  ['UPI-CHAAYOS-chaayos@paytm-PYTM0123456-{ref}-UPI', 120, 380],
]

const MONTHLY: [string, number, number][] = [
  // narration, day of month, amount (negative = debit)
  ['NEFT CR-CITI0000001-ACME TECHNOLOGIES PRIVATE LIMITED-SALARY {mon}', 1, 142500],
  ['IMPS-{ref}-RENT-PRIYA SHARMA-HDFC-XXXXXX4410', 3, -32000],
  ['ACH D- BAJAJ FINANCE LTD-EMI {ref}', 5, -8450],
  ['ACH D- ZERODHA BROKING LTD SIP-{ref}', 7, -15000],
  ['UPI-BESCOM-bescom@billdesk-HDFC0000001-{ref}-Electricity bill', 9, -1860],
  ['UPI-AIRTEL-airtelpayments@airtel-AIRP0000001-{ref}-Postpaid', 11, -799],
  ['ME DC SI 416021XXXXXX4821 NETFLIX COM', 14, -649],
  ['UPI-SPOTIFY INDIA-spotify@hdfcbank-HDFC0000001-{ref}-Autopay', 15, -119],
  ['UPI-CRED CLUB-cred.club@axisbank-UTIB0000100-{ref}-Credit card bill', 18, -12400],
  ['ATW-416021XXXXXX4821-S1ANMU01-BENGALURU', 20, -3000],
  ['UPI-ACT FIBERNET-actfibernet@icici-ICIC0000103-{ref}-Broadband', 22, -1179],
  ['UPI-CULTFIT-curefit@icici-ICIC0000103-{ref}-Membership', 24, -1499],
  ['UPI-LIC OF INDIA-licindia@sbi-SBIN0000001-{ref}-Premium', 26, -2450],
]

const EXTRAS: [string, number][] = [
  ['UPI-MAKEMYTRIP INDIA PVT-makemytrip@icici-ICIC0000103-{ref}-Flight', -8640],
  ['UPI-IRCTC-irctc@sbi-SBIN0000001-{ref}-Ticket', -1835],
  ['UPI-AMAZON-refund@apl-UTIB0000100-{ref}-Refund', 1299],
  ['UPI-RAHUL VERMA-rahulverma@okhdfcbank-HDFC0000001-{ref}-Dinner split', 850],
  ['UPI-ANKIT GUPTA-9876543210@ybl-YESB0YBLUPI-{ref}-Trip share', -2400],
  ['CREDIT INTEREST CAPITALISED', 412],
  ['SMS ALERT CHARGES INCL GST', -17.7],
]

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export function sampleStatementCsv(today = new Date()): string {
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const ref = () => String(Math.floor(400000000000 + rand() * 99999999999))
  const pad = (n: number) => String(n).padStart(2, '0')

  const rows: { date: Date; desc: string; amount: number }[] = []
  for (let back = 2; back >= 0; back--) {
    const y = today.getFullYear()
    const m = today.getMonth() - back
    const first = new Date(y, m, 1)
    const lastDay = back === 0 ? today.getDate() : new Date(y, m + 1, 0).getDate()
    const mon = MON[first.getMonth()]
    for (const [desc, day, amount] of MONTHLY) {
      if (day > lastDay) continue
      rows.push({ date: new Date(first.getFullYear(), first.getMonth(), day), desc: desc.replace('{mon}', mon), amount })
    }
    const count = Math.round(lastDay * 1.3)
    for (let i = 0; i < count; i++) {
      const [desc, min, max] = SPENDS[Math.floor(rand() * SPENDS.length)]
      const day = 1 + Math.floor(rand() * lastDay)
      rows.push({ date: new Date(first.getFullYear(), first.getMonth(), day), desc, amount: -Math.round(min + rand() * (max - min)) })
    }
    EXTRAS.forEach(([desc, amount], i) => {
      if (rand() < 0.6 || i >= 5) {
        const day = 1 + Math.floor(rand() * lastDay)
        rows.push({ date: new Date(first.getFullYear(), first.getMonth(), day), desc, amount })
      }
    })
  }
  rows.sort((a, b) => +a.date - +b.date)

  const fmt = (n: number) => (n ? n.toFixed(2) : '')
  const lines = [
    'HDFC BANK Ltd.,,,,,,',
    'Statement of account,,,,,,',
    'Account No :,50100XXXXXX123,,,,,',
    'Account Holder :,SAMPLE CUSTOMER,,,,,',
    ',,,,,,',
    'Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance',
  ]
  let bal = 58250.4
  for (const r of rows) {
    bal = Math.round((bal + r.amount) * 100) / 100
    const d = `${pad(r.date.getDate())}/${pad(r.date.getMonth() + 1)}/${String(r.date.getFullYear()).slice(2)}`
    const desc = r.desc.replace('{ref}', ref())
    lines.push([d, `"${desc}"`, ref(), d, fmt(r.amount < 0 ? -r.amount : 0), fmt(r.amount > 0 ? r.amount : 0), bal.toFixed(2)].join(','))
  }
  return lines.join('\n')
}

export const sampleFile = () =>
  new File([sampleStatementCsv()], 'Sample HDFC statement.csv', { type: 'text/csv' })
