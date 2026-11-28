import type { CategorySource } from './types'

/**
 * Keyword rules for Indian merchants and narrations. Checked top to bottom, first match wins,
 * so specific rules (Swiggy Instamart, Amazon Prime) sit above generic ones (Swiggy, Amazon).
 * Keywords match on word boundaries against the lower-cased narration.
 */
const DEBIT_RULES: [string, string[]][] = [
  ['cardbill', ['credit card', 'cc payment', 'ccpay', 'cred club', 'cred.club', 'dreamplug', 'card bill', 'autopay si']],
  ['groceries', ['swiggy instamart', 'instamart', 'bigbasket', 'big basket', 'blinkit', 'grofers', 'zepto', 'kiranakart', 'dmart', 'avenue supermarts', 'jiomart', 'reliance fresh', 'reliance smart', 'more retail', 'spencers', 'nature basket', 'star bazaar', 'ratnadeep', 'milkbasket', 'country delight', 'licious', 'freshtohome', 'supermarket', 'kirana', 'provision', 'vegetables', 'dairy']],
  ['subscriptions', ['netflix', 'spotify', 'amazon prime', 'prime video', 'primevideo', 'hotstar', 'disney', 'jiocinema', 'jiohotstar', 'sonyliv', 'zee5', 'youtube', 'google play', 'googleplay', 'apple.com', 'apple services', 'itunes', 'linkedin', 'openai', 'chatgpt', 'anthropic', 'claude.ai', 'microsoft', 'adobe', 'notion', 'audible', 'kindle', 'gaana', 'wynk']],
  ['food', ['swiggy', 'zomato', 'eatsure', 'faasos', 'behrouz', 'box8', 'eatclub', 'dominos', 'domino', 'pizza hut', 'mcdonald', 'mcdonalds', 'kfc', 'burger king', 'subway', 'starbucks', 'cafe coffee day', 'ccd', 'chaayos', 'chai point', 'third wave', 'blue tokai', 'haldiram', 'barbeque nation', 'theobroma', 'wow momo', 'biryani', 'restaurant', 'restro', 'cafe', 'dhaba', 'bakery', 'sweets', 'food', 'kitchen', 'hotel saravana', 'canteen']],
  ['transport', ['uber', 'ola', 'olacabs', 'ani technologies', 'rapido', 'roppen', 'namma yatri', 'blusmart', 'meru', 'metro', 'dmrc', 'bmrcl', 'mmrc', 'fastag', 'toll', 'nhai', 'indian oil', 'iocl', 'bharat petroleum', 'bpcl', 'hpcl', 'hindustan petroleum', 'shell', 'nayara', 'petrol', 'fuel', 'filling station', 'parking', 'yulu', 'bounce']],
  ['travel', ['irctc', 'makemytrip', 'make my trip', 'goibibo', 'cleartrip', 'yatra', 'ixigo', 'redbus', 'abhibus', 'indigo', 'interglobe', 'air india', 'vistara', 'akasa', 'spicejet', 'airasia', 'oyo', 'airbnb', 'booking.com', 'agoda', 'treebo', 'fabhotels', 'taj hotels', 'marriott', 'thomas cook', 'zoomcar', 'expedia', 'airport']],
  ['entertainment', ['bookmyshow', 'book my show', 'pvr', 'inox', 'cinepolis', 'cinema', 'district', 'paytm insider', 'steam', 'playstation', 'xbox', 'dream11', 'mpl', 'gaming', 'zoo', 'wonderla', 'imagicaa']],
  ['shopping', ['amazon', 'amzn', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho', 'tata cliq', 'tatacliq', 'snapdeal', 'croma', 'reliance digital', 'vijay sales', 'decathlon', 'ikea', 'lifestyle', 'westside', 'pantaloons', 'shoppers stop', 'max fashion', 'trends', 'zara', 'uniqlo', 'lenskart', 'firstcry', 'pepperfry', 'urban ladder', 'tanishq', 'caratlane', 'boat', 'apple store', 'mall', 'store', 'mart', 'retail', 'fashion']],
  ['bills', ['electricity', 'bescom', 'msedcl', 'mahavitaran', 'tata power', 'adani electricity', 'bses', 'tneb', 'tangedco', 'cesc', 'torrent power', 'tsspdcl', 'apspdcl', 'kseb', 'uppcl', 'water bill', 'jal board', 'indane', 'hp gas', 'bharat gas', 'mahanagar gas', 'igl', 'piped gas', 'act fibernet', 'hathway', 'excitel', 'broadband', 'tata play', 'tatasky', 'dish tv', 'dth', 'recharge', 'jio', 'reliance jio', 'airtel', 'vodafone', 'vi prepaid', 'vi postpaid', 'bsnl', 'postpaid', 'prepaid', 'bbps', 'billdesk', 'bill pay', 'billpay', 'utility']],
  ['health', ['apollo', 'pharmeasy', 'netmeds', '1mg', 'tata 1mg', 'medplus', 'practo', 'hospital', 'clinic', 'pharmacy', 'medical', 'chemist', 'diagnostic', 'diagnostics', 'pathology', 'lal path', 'thyrocare', 'dental', 'cult.fit', 'cultfit', 'curefit', 'gym', 'fitness', 'healthify']],
  ['education', ['byju', 'byjus', 'unacademy', 'vedantu', 'upgrad', 'coursera', 'udemy', 'physicswallah', 'school', 'college', 'university', 'tuition', 'academy', 'exam fee', 'books']],
  ['insurance', ['insurance', 'lic of india', 'licindia', 'life insurance', 'policybazaar', 'hdfc life', 'hdfc ergo', 'icici pru', 'icici lombard', 'sbi life', 'max life', 'star health', 'niva bupa', 'care health', 'acko', 'go digit', 'tata aig', 'bajaj allianz', 'premium']],
  ['investments', ['zerodha', 'groww', 'upstox', 'angel one', 'angel broking', 'kuvera', 'paytm money', 'smallcase', 'coin by zerodha', 'mutual fund', 'mf', 'sip', 'nps', 'ppf', 'cams', 'kfintech', 'bse star', 'indian clearing', 'iccl', 'nsdl', 'cdsl', 'fixed deposit', 'recurring deposit', 'rd installment', 'sgb', 'gold bond', 'trade', 'securities']],
  ['emi', ['emi', 'loan', 'bajaj finance', 'bajaj finserv', 'home loan', 'personal loan', 'car loan', 'lendingkart', 'kreditbee', 'moneyview', 'navi', 'cashe', 'slice', 'simpl', 'lazypay', 'zestmoney']],
  ['rent', ['rent', 'nobroker', 'nestaway', 'housing.com', 'magicbricks', 'maintenance', 'society', 'apartment', 'flat', 'pg ', 'mygate']],
  ['cash', ['atm', 'atw', 'nwd', 'eaw', 'cash wdl', 'cash withdrawal', 'self withdrawal']],
  ['fees', ['charges', 'chrg', 'chgs', 'fee', 'fees', 'gst', 'sms alert', 'annual fee', 'penalty', 'min bal', 'non maintenance', 'amc', 'debit card', 'dc annual', 'cheque book', 'stamp duty', 'tds']],
]

const CREDIT_RULES: [string, string[]][] = [
  ['refunds', ['refund', 'reversal', 'reversed', 'rev', 'cashback', 'cash back', 'chargeback', 'return']],
  ['income', ['salary', 'sal', 'payroll', 'stipend', 'bonus', 'interest', 'int pd', 'int.pd', 'int credit', 'dividend', 'div', 'pension', 'incentive', 'reimbursement']],
  ['investments', ['zerodha', 'groww', 'upstox', 'redemption', 'mutual fund', 'iccl', 'indian clearing', 'maturity']],
  ['cardbill', ['credit card']],
]

const compile = (rules: [string, string[]][]) =>
  rules.map(([cat, words]) => {
    const alt = words.map((w) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
    return [cat, new RegExp(`(^|[^a-z0-9])(${alt})(?=$|[^a-z0-9])`, 'i')] as const
  })

const DEBIT = compile(DEBIT_RULES)
const CREDIT = compile(CREDIT_RULES)

const PERSON_TRANSFER = /(upi|imps|neft|rtgs|p2a|by transfer|to transfer|trf|fund transfer)/i

export function ruleCategory(description: string, amount: number): { category: string; source: CategorySource } {
  const text = description.toLowerCase()
  for (const [cat, re] of amount < 0 ? DEBIT : CREDIT) if (re.test(text)) return { category: cat, source: 'rule' }
  if (amount > 0) return { category: PERSON_TRANSFER.test(text) ? 'transfers' : 'income', source: 'default' }
  return { category: PERSON_TRANSFER.test(text) ? 'transfers' : 'other', source: 'default' }
}
