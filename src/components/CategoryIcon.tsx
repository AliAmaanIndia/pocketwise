import { Bus, MoreHorizontal, ShoppingBag, Utensils } from 'lucide-react'
import { Category } from '../types'

interface CategoryIconProps {
  category: Category
  className?: string
}

export function CategoryIcon({
  category,
  className = 'h-4 w-4',
}: CategoryIconProps) {
  switch (category) {
    case 'Food':
      return <Utensils className={className} aria-hidden="true" />
    case 'Travel':
      return <Bus className={className} aria-hidden="true" />
    case 'Shopping':
      return <ShoppingBag className={className} aria-hidden="true" />
    case 'Other':
      return <MoreHorizontal className={className} aria-hidden="true" />
  }
}
