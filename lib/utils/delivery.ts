import type { DeliveryStatus } from '@/lib/types'

export function calcDeliveryStatus(
  orderedQty: number,
  deliveredQty: number | null
): DeliveryStatus {
  if (deliveredQty === null || deliveredQty === undefined) return 'pending'
  if (deliveredQty === orderedQty) return 'matched'
  if (deliveredQty < orderedQty) return 'shortage'
  return 'excess'
}

export function calcDifference(
  orderedQty: number,
  deliveredQty: number | null
): number | null {
  if (deliveredQty === null || deliveredQty === undefined) return null
  return deliveredQty - orderedQty
}

export function statusLabel(status: DeliveryStatus): string {
  const map: Record<DeliveryStatus, string> = {
    pending: '未確認',
    matched: '一致',
    shortage: '不足',
    excess: '超過',
    issue: '問題あり',
  }
  return map[status]
}

export function statusColor(status: DeliveryStatus): string {
  const map: Record<DeliveryStatus, string> = {
    pending: 'yellow',
    matched: 'green',
    shortage: 'red',
    excess: 'orange',
    issue: 'purple',
  }
  return map[status]
}
