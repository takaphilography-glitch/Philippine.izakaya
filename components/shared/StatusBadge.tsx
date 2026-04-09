'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { DeliveryStatus } from '@/lib/types'
import { statusLabel } from '@/lib/utils/delivery'

interface StatusBadgeProps {
  status: DeliveryStatus
  className?: string
}

const statusClasses: Record<DeliveryStatus, string> = {
  matched: 'bg-green-500/15 text-green-400 border border-green-500/30 hover:bg-green-500/20',
  pending: 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 hover:bg-yellow-500/20',
  shortage: 'bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/20',
  excess: 'bg-orange-500/15 text-orange-400 border border-orange-500/30 hover:bg-orange-500/20',
  issue: 'bg-purple-500/15 text-purple-400 border border-purple-500/30 hover:bg-purple-500/20',
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'text-xs font-medium px-2 py-0.5 rounded-md border',
        statusClasses[status],
        className
      )}
    >
      {statusLabel(status)}
    </Badge>
  )
}
