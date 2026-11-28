import {
  ArrowLeftRight, Banknote, Car, CircleDashed, Clapperboard, CreditCard, GraduationCap, HeartPulse, Home, Landmark,
  Plane, Receipt, Repeat, Shield, ShoppingBag, ShoppingBasket, TrendingUp, Undo2, Utensils, Wallet, Zap,
  type LucideIcon,
} from 'lucide-react'
import { categoryOf } from '../lib/categories'

const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, 'shopping-basket': ShoppingBasket, 'shopping-bag': ShoppingBag, car: Car, plane: Plane, zap: Zap,
  repeat: Repeat, clapperboard: Clapperboard, 'heart-pulse': HeartPulse, 'graduation-cap': GraduationCap, home: Home,
  landmark: Landmark, shield: Shield, 'trending-up': TrendingUp, banknote: Banknote, receipt: Receipt,
  'credit-card': CreditCard, 'arrow-left-right': ArrowLeftRight, wallet: Wallet, 'undo-2': Undo2, 'circle-dashed': CircleDashed,
}

/** Tinted rounded square with the category icon. */
export function CategoryIcon({ id, size = 32 }: { id: string; size?: number }) {
  const c = categoryOf(id)
  const Icon = ICONS[c.icon] ?? CircleDashed
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-[10px]"
      style={{ width: size, height: size, background: `${c.color}1f`, color: c.color }}
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={2.2} />
    </span>
  )
}
