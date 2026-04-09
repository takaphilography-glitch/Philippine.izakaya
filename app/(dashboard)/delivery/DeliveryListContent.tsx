'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils/format'
import { ClipboardCheck, Package, ChevronRight, Building2 } from 'lucide-react'
import type { DeliveryStatus } from '@/lib/types'

interface Props {
  orders: any[]
  highlightOrderId: string | null
}

const categoryColors: Record<string, string> = {
  vegetables: 'text-green-400 bg-green-500/10',
  meat: 'text-red-400 bg-red-500/10',
  alcohol: 'text-purple-400 bg-purple-500/10',
  others: 'text-blue-400 bg-blue-500/10',
}

const categoryLabels: Record<string, string> = {
  vegetables: '野菜',
  meat: '肉',
  alcohol: 'アルコール',
  others: 'その他',
}

export function DeliveryListContent({ orders, highlightOrderId }: Props) {
  const getOrderStatus = (order: any): DeliveryStatus => {
    const delivery = order.deliveries?.[0]
    if (!delivery) return 'pending'
    return delivery.overall_status ?? 'pending'
  }

  const getPendingCount = (order: any): number => {
    return (order.items ?? []).filter((item: any) =>
      !item.delivery_items?.length || item.delivery_items[0]?.status === 'pending'
    ).length
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <PageHeader
        title="納品確認"
        description="発注ごとに納品数量を確認・入力します"
      />

      {orders.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="確認待ちの発注はありません"
          description="発注データを登録すると、ここに表示されます"
          action={
            <Link href="/orders?action=new">
              <Button size="sm">発注を登録する</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const status = getOrderStatus(order)
            const pendingCount = getPendingCount(order)
            const totalItems = order.items?.length ?? 0
            const confirmedCount = totalItems - pendingCount
            const isHighlighted = order.id === highlightOrderId
            const deliveryId = order.deliveries?.[0]?.id

            return (
              <Link
                key={order.id}
                href={deliveryId ? `/delivery/${deliveryId}` : `/delivery/new?order=${order.id}`}
                className={cn(
                  'block bg-card border rounded-xl p-5 hover:bg-card/80 transition-all cursor-pointer',
                  isHighlighted ? 'border-primary' : 'border-border',
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={cn(
                      'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
                      categoryColors[order.supplier?.category] ?? 'bg-secondary text-muted-foreground'
                    )}>
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{order.supplier?.name}</span>
                        <span className={cn(
                          'text-[10px] font-medium px-1.5 py-0.5 rounded',
                          categoryColors[order.supplier?.category] ?? 'bg-secondary text-muted-foreground'
                        )}>
                          {categoryLabels[order.supplier?.category] ?? order.supplier?.category}
                        </span>
                        {order.order_reference_no && (
                          <span className="text-xs text-muted-foreground">#{order.order_reference_no}</span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        納品日: {formatDate(order.delivery_date)}
                      </p>

                      {/* Items preview */}
                      <div className="flex flex-wrap gap-1 mt-2">
                        {(order.items ?? []).slice(0, 4).map((item: any) => (
                          <span
                            key={item.id}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-secondary text-muted-foreground"
                          >
                            {item.supplier_product?.product?.internal_name ?? item.supplier_product?.supplier_product_name}
                            <span className="ml-1 text-foreground/70">{item.ordered_quantity}{item.unit}</span>
                          </span>
                        ))}
                        {(order.items?.length ?? 0) > 4 && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-secondary text-muted-foreground">
                            +{(order.items?.length ?? 0) - 4}件
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <StatusBadge status={status} />
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">{confirmedCount}/{totalItems}</p>
                        <div className="w-16 h-1 bg-secondary rounded-full overflow-hidden mt-1">
                          <div
                            className="h-full bg-green-500 rounded-full"
                            style={{ width: `${totalItems > 0 ? (confirmedCount / totalItems) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
