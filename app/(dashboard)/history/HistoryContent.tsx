'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatDate, formatDateTime } from '@/lib/utils/format'
import { History, Camera, ChevronRight, ExternalLink } from 'lucide-react'
import type { DeliveryStatus } from '@/lib/types'

interface Props {
  deliveries: any[]
  suppliers: any[]
  filters: { from: string; to: string; supplier: string; status: string }
}

const categoryColors: Record<string, string> = {
  vegetables: 'text-green-400',
  meat: 'text-red-400',
  alcohol: 'text-purple-400',
  others: 'text-blue-400',
}

export function HistoryContent({ deliveries, suppliers, filters }: Props) {
  const router = useRouter()

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams()
    params.set('from', filters.from)
    params.set('to', filters.to)
    if (filters.supplier) params.set('supplier', filters.supplier)
    if (filters.status) params.set('status', filters.status)
    if (value) params.set(key, value)
    else params.delete(key)
    router.push(`/history?${params.toString()}`)
  }

  const totalWithIssues = deliveries.filter((d) => ['shortage', 'excess', 'issue'].includes(d.overall_status)).length

  return (
    <div className="space-y-4 max-w-4xl">
      <PageHeader
        title="履歴"
        description="過去の納品確認履歴を確認します"
      />

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: '確認済み', value: deliveries.length, color: 'text-foreground' },
          { label: '差異あり', value: totalWithIssues, color: 'text-red-400' },
          { label: '完全一致', value: deliveries.filter((d) => d.overall_status === 'matched').length, color: 'text-green-400' },
        ].map((stat) => (
          <div key={stat.label} className="stat-card">
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className={cn('text-2xl font-bold mt-1', stat.color)}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={filters.from}
              onChange={(e) => updateFilter('from', e.target.value)}
              className="h-8 text-sm bg-secondary/50 w-36"
            />
            <span className="text-xs text-muted-foreground">〜</span>
            <Input
              type="date"
              value={filters.to}
              onChange={(e) => updateFilter('to', e.target.value)}
              className="h-8 text-sm bg-secondary/50 w-36"
            />
          </div>

          <Select
            value={filters.supplier || '__all__'}
            onValueChange={(v) => updateFilter('supplier', (v ?? '') === '__all__' ? '' : (v ?? ''))}
          >
            <SelectTrigger className="h-8 text-sm bg-secondary/50 w-36">
              <SelectValue placeholder="発注先" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">すべての発注先</SelectItem>
              {suppliers.map((s: any) => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.status || '__all__'}
            onValueChange={(v) => updateFilter('status', (v ?? '') === '__all__' ? '' : (v ?? ''))}
          >
            <SelectTrigger className="h-8 text-sm bg-secondary/50 w-32">
              <SelectValue placeholder="ステータス" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">すべて</SelectItem>
              <SelectItem value="pending">未確認</SelectItem>
              <SelectItem value="matched">一致</SelectItem>
              <SelectItem value="shortage">不足</SelectItem>
              <SelectItem value="excess">超過</SelectItem>
              <SelectItem value="issue">問題あり</SelectItem>
            </SelectContent>
          </Select>

          <span className="ml-auto text-xs text-muted-foreground">{deliveries.length}件</span>
        </div>
      </div>

      {/* List */}
      {deliveries.length === 0 ? (
        <EmptyState
          icon={History}
          title="履歴がありません"
          description="指定した期間の納品確認履歴が見つかりません"
        />
      ) : (
        <div className="space-y-2">
          {deliveries.map((d: any) => {
            const order = d.purchase_order
            const supplier = order?.supplier
            const items = d.items ?? []
            const photoCount = d.photos?.length ?? 0
            const withDiff = items.filter((i: any) => i.status !== 'matched' && i.status !== 'pending').length

            return (
              <Link
                key={d.id}
                href={`/delivery/${d.id}`}
                className="block bg-card border border-border rounded-xl p-4 hover:bg-card/80 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={cn('text-sm font-semibold', categoryColors[supplier?.category] ?? '')}>
                        {supplier?.name}
                      </span>
                      {order?.order_reference_no && (
                        <span className="text-xs text-muted-foreground">#{order.order_reference_no}</span>
                      )}
                      <StatusBadge status={d.overall_status as DeliveryStatus} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      納品日: {formatDate(order?.delivery_date)}
                      {d.checked_at && (
                        <span className="ml-2">確認: {formatDateTime(d.checked_at)}</span>
                      )}
                    </p>

                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs text-muted-foreground">
                        {items.length}品目
                        {withDiff > 0 && (
                          <span className="ml-1 text-red-400 font-medium">（差異{withDiff}件）</span>
                        )}
                      </span>
                      {photoCount > 0 && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Camera className="w-3 h-3" />{photoCount}枚
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
