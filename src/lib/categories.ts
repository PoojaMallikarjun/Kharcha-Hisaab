export interface Category {
  id: string
  label: string
  color: string // used for charts and the category dot
  icon: string // lucide icon name, resolved in components/CategoryIcon
}

// Colours are distinct in hue and readable on both light and dark surfaces.
export const CATEGORIES: Category[] = [
  { id: 'food', label: 'Food & Dining', color: '#f97316', icon: 'utensils' },
  { id: 'groceries', label: 'Groceries', color: '#22c55e', icon: 'shopping-basket' },
  { id: 'shopping', label: 'Shopping', color: '#ec4899', icon: 'shopping-bag' },
  { id: 'transport', label: 'Transport & Fuel', color: '#3b82f6', icon: 'car' },
  { id: 'travel', label: 'Travel', color: '#06b6d4', icon: 'plane' },
  { id: 'bills', label: 'Bills & Recharges', color: '#eab308', icon: 'zap' },
  { id: 'subscriptions', label: 'Subscriptions', color: '#a855f7', icon: 'repeat' },
  { id: 'entertainment', label: 'Entertainment', color: '#f43f5e', icon: 'clapperboard' },
  { id: 'health', label: 'Health & Fitness', color: '#14b8a6', icon: 'heart-pulse' },
  { id: 'education', label: 'Education', color: '#6366f1', icon: 'graduation-cap' },
  { id: 'rent', label: 'Rent & Housing', color: '#8b5cf6', icon: 'home' },
  { id: 'emi', label: 'Loans & EMI', color: '#ef4444', icon: 'landmark' },
  { id: 'insurance', label: 'Insurance', color: '#0ea5e9', icon: 'shield' },
  { id: 'investments', label: 'Investments', color: '#10b981', icon: 'trending-up' },
  { id: 'cash', label: 'Cash Withdrawal', color: '#84cc16', icon: 'banknote' },
  { id: 'fees', label: 'Bank Charges', color: '#78716c', icon: 'receipt' },
  { id: 'cardbill', label: 'Credit Card Bill', color: '#64748b', icon: 'credit-card' },
  { id: 'transfers', label: 'Transfers', color: '#94a3b8', icon: 'arrow-left-right' },
  { id: 'income', label: 'Income', color: '#16a34a', icon: 'wallet' },
  { id: 'refunds', label: 'Refunds & Cashback', color: '#0d9488', icon: 'undo-2' },
  { id: 'other', label: 'Other', color: '#a1a1aa', icon: 'circle-dashed' },
]

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<string, Category>
export const categoryOf = (id: string) => CATEGORY_BY_ID[id] ?? CATEGORY_BY_ID.other
