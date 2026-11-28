import { describe, expect, it } from 'vitest'
import Papa from 'papaparse'
import { parseAmount } from './parse/amounts'
import { parseDate } from './parse/dates'
import { parseStatementLines } from './parse/lines'
import { parseOfx } from './parse/ofx'
import { detectMapping, tableToTxns } from './parse/table'
import { ruleCategory } from './categorize'
import { cleanMerchant } from './merchant'
import { sampleStatementCsv } from './sample'

const csv = (s: string) => Papa.parse<string[]>(s.trim(), { skipEmptyLines: true }).data

describe('dates', () => {
  it.each([
    ['01/04/24', '2024-04-01'],
    ['01-04-2024', '2024-04-01'],
    ['1 Apr 2024', '2024-04-01'],
    ['01-APR-24', '2024-04-01'],
    ['01 April, 2024', '2024-04-01'],
    ['2024-04-01', '2024-04-01'],
    ['01/04/2024 10:22:31', '2024-04-01'],
    ['45383', '2024-04-01'], // Excel serial
  ])('%s', (input, out) => expect(parseDate(input)).toBe(out))

  it('rejects junk and impossible dates', () => {
    expect(parseDate('31/02/2024')).toBeNull()
    expect(parseDate('412345678901')).toBeNull()
    expect(parseDate('Narration')).toBeNull()
  })
})

describe('amounts', () => {
  it.each([
    ['1,23,456.78', 123456.78, undefined],
    ['₹ 500', 500, undefined],
    ['(250.00)', -250, undefined],
    ['1,000.00 Cr', 1000, 'cr'],
    ['300.00Dr', 300, 'dr'],
    ['-45.5', -45.5, undefined],
  ])('%s', (input, value, marker) => expect(parseAmount(input)).toEqual({ value, marker }))

  it('rejects text', () => expect(parseAmount('UPI/1234/abc')).toBeNull())
})

describe('table statements', () => {
  it('HDFC: preamble lines, Withdrawal/Deposit columns, wrapped narration', () => {
    const rows = csv(`
HDFC BANK Ltd.,,,,,,
Account No : 50100XXXX,,,,,,
,,,,,,
Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/04/24,UPI-SWIGGY-swiggy@icici-ICIC0000103-412345678901-Payment,0000412345678901,01/04/24,450.00,,9550.00
,for order 123,,,,,
02/04/24,NEFT CR-CITI0000001-ACME TECH-SALARY APR,0000123,02/04/24,,"1,00,000.00","1,09,550.00"
`)
    const d = detectMapping(rows)
    expect(d.confident).toBe(true)
    expect(d.mapping.headerRow).toBe(3)
    const t = tableToTxns(rows, d.mapping)
    expect(t).toHaveLength(2)
    expect(t[0]).toMatchObject({ date: '2024-04-01', amount: -450, balance: 9550 })
    expect(t[0].description).toContain('for order 123')
    expect(t[1]).toMatchObject({ date: '2024-04-02', amount: 100000 })
  })

  it('SBI: Txn Date / Value Date / Debit / Credit, picks txn date', () => {
    const rows = csv(`
Txn Date,Value Date,Description,Ref No./Cheque No.,Debit,Credit,Balance
5 Apr 2024,6 Apr 2024,TO TRANSFER-UPI/DR/412345678901/ZOMATO/YESB/zomato@ybl/Pay--,TRANSFER TO 4897,320.00,,"5,180.00"
7 Apr 2024,7 Apr 2024,BY TRANSFER-UPI/CR/412345678902/RAHUL/HDFC/rahul@okhdfc/Pay--,TRANSFER FROM 1234,,500.00,"5,680.00"
`)
    const d = detectMapping(rows)
    expect(d.mapping.roles[0]).toBe('date')
    expect(d.mapping.roles[1]).toBe('ignore')
    const t = tableToTxns(rows, d.mapping)
    expect(t.map((x) => x.amount)).toEqual([-320, 500])
    expect(t[0].date).toBe('2024-04-05')
  })

  it('Kotak: single Amount + Dr/Cr column', () => {
    const rows = csv(`
Sl. No.,Transaction Date,Value Date,Description,Chq / Ref No.,Amount,Dr / Cr,Balance,Dr / Cr
1,01-04-2024,01-04-2024,UPI/BLINKIT/412345678901/UPI,UPI-412345678901,234.00,DR,"10,000.00",CR
2,02-04-2024,02-04-2024,IMPS-412345678902-MOM,IMPS-412345678902,"5,000.00",CR,"15,000.00",CR
`)
    const d = detectMapping(rows)
    expect(d.confident).toBe(true)
    const t = tableToTxns(rows, d.mapping)
    expect(t.map((x) => x.amount)).toEqual([-234, 5000])
  })

  it('unsigned amount column: direction comes from the running balance', () => {
    const rows = csv(`
Date,Particulars,Amount,Balance
01/04/2024,Opening Balance,,"1,000.00"
02/04/2024,POS AMAZON,200.00,800.00
03/04/2024,NEFT SALARY,"1,000.00","1,800.00"
`)
    const t = tableToTxns(rows, detectMapping(rows).mapping)
    expect(t.map((x) => x.amount)).toEqual([-200, 1000])
  })

  it('no header row: falls back to content and is not confident', () => {
    const rows = csv(`
01/04/2024,SWIGGY ORDER,-450.00
02/04/2024,SALARY,50000.00
`)
    const d = detectMapping(rows)
    expect(d.confident).toBe(false)
    expect(d.mapping.roles).toEqual(['date', 'description', 'amount'])
    expect(tableToTxns(rows, d.mapping).map((x) => x.amount)).toEqual([-450, 50000])
  })

  it('the sample statement parses end to end', () => {
    const rows = csv(sampleStatementCsv(new Date(2026, 10, 28)))
    const d = detectMapping(rows)
    expect(d.confident).toBe(true)
    const t = tableToTxns(rows, d.mapping)
    expect(t.length).toBeGreaterThan(100)
    expect(t.some((x) => x.amount === 142500)).toBe(true)
  })
})

describe('PDF / OCR lines', () => {
  it('HDFC-style lines with value date, ref and wrapped narration', () => {
    const t = parseStatementLines([
      'Page No .: 1 Statement of account',
      'Date Narration Chq./Ref.No. Value Dt Withdrawal Amt. Deposit Amt. Closing Balance',
      '01/04/24 UPI-SWIGGY-SWIGGY@ICICI-ICIC0000103- 0000412345678901 01/04/24 450.00 9,550.00',
      '412345678901-PAYMENT FOR ORDER',
      '02/04/24 NEFT CR-CITI0000001-ACME TECH-SALARY 0000123 02/04/24 1,00,000.00 1,09,550.00',
      '03/04/24 ATW-416021XXXXXX4821-S1ANMU01-BENGALURU 0000999 03/04/24 2,000.00 1,07,550.00',
    ])
    expect(t.map((x) => x.amount)).toEqual([-450, 100000, -2000])
    expect(t[0].description).toContain('PAYMENT FOR ORDER')
    expect(t[1].balance).toBe(109550)
  })

  it('SBI-style: two dates, debit/credit with opening balance', () => {
    const t = parseStatementLines([
      'Balance as on 1 Apr 2024 : 10,000.00',
      'Opening Balance 10,000.00',
      '1 Apr 2024 1 Apr 2024 TO TRANSFER-UPI/DR/412345678901/ZOMATO 320.00 9,680.00',
      '2 Apr 2024 2 Apr 2024 BY TRANSFER-UPI/CR/412345678902/RAHUL 500.00 10,180.00',
    ])
    expect(t.map((x) => x.amount)).toEqual([-320, 500])
  })

  it('credit card style with Cr markers and no balance', () => {
    const t = parseStatementLines([
      '12 Mar 2024 AMAZON PAY IN BANGALORE 1,234.00',
      '15 Mar 2024 PAYMENT RECEIVED THANK YOU 5,000.00 Cr',
    ])
    expect(t.map((x) => x.amount)).toEqual([-1234, 5000])
  })
})

describe('OFX', () => {
  it('parses unclosed SGML tags', () => {
    const t = parseOfx(`<OFX><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20240401120000<TRNAMT>-450.00<FITID>1<NAME>SWIGGY
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20240402<TRNAMT>1000<FITID>2<NAME>SALARY
</BANKTRANLIST></OFX>`)
    expect(t).toEqual([
      { date: '2024-04-01', description: 'SWIGGY', amount: -450, ref: '1' },
      { date: '2024-04-02', description: 'SALARY', amount: 1000, ref: '2' },
    ])
  })
})

describe('merchants and categories', () => {
  it.each([
    ['UPI-SWIGGY-swiggy@icici-ICIC0000103-412345678901-Payment', 'Swiggy'],
    ['TO TRANSFER-UPI/DR/412345678901/RAHUL KUMAR/YESB/rahul@ybl/Pay--', 'Rahul Kumar'],
    ['UPI/P2M/412345678901/ZEPTO MARKETPLACE PRIVATE/Payment/YES BANK', 'Zepto Marketplace'],
    ['POS 416021XXXXXX4821 AMAZON PAY INDIA PRIVATE', 'Amazon'],
    ['ATW-416021XXXXXX4821-S1ANMU01-MUMBAI', 'ATM withdrawal'],
    ['ME DC SI 416021XXXXXX4821 NETFLIX COM', 'Netflix'],
    ['NEFT CR-CITI0000001-ACME TECHNOLOGIES PRIVATE LIMITED-SALARY', 'Acme Technologies'],
  ])('%s -> %s', (desc, name) => expect(cleanMerchant(desc)).toBe(name))

  it.each([
    ['UPI-SWIGGY-swiggy@icici-ICIC0000103-412345678901', -300, 'food'],
    ['UPI-SWIGGY INSTAMART-instamart@icici', -300, 'groceries'],
    ['ME DC SI 416021XXXXXX4821 NETFLIX COM', -649, 'subscriptions'],
    ['UPI-UBER INDIA SYSTEMS PVT-uber@axisbank', -200, 'transport'],
    ['ACH D- ZERODHA BROKING LTD SIP', -15000, 'investments'],
    ['NEFT CR-CITI0000001-ACME TECHNOLOGIES-SALARY NOV', 142500, 'income'],
    ['UPI-AMAZON-refund@apl-Refund', 1299, 'refunds'],
    ['UPI-RAHUL VERMA-rahulverma@okhdfcbank-Dinner', 850, 'transfers'],
    ['UPI-ANKIT GUPTA-9876543210@ybl-Trip share', -2400, 'transfers'],
    ['UPI-CRED CLUB-cred.club@axisbank-Credit card bill', -12400, 'cardbill'],
    ['ATW-416021XXXXXX4821-S1ANMU01-BENGALURU', -3000, 'cash'],
    ['SMS ALERT CHARGES INCL GST', -17.7, 'fees'],
  ])('%s', (desc, amount, cat) => expect(ruleCategory(desc, amount).category).toBe(cat))
})
