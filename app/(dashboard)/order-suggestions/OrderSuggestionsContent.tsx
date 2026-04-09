'use client'

import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { URGENCY_CONFIG } from '@/lib/utils/inventory'
import { formatDate } from '@/lib/utils/format'
import { Lightbulb, AlertTriangle, CheckCircle2, TrendingUp, Package, Clock, Truck } from 'lucide-react'
import type { OrderSuggestionRow } from '@/lib/types'

interface Props {
  suggestions: OrderSuggestionRow[]
}

function UrgencyBadge({ urgency }: { urgency: OrderSuggestionRow['urgency'] }) {
  const cfg = URGENCY_CONFIG[urgency]
  return (
    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-md', cfg.colorClass, cfg.bgClass)}>
      {cfg.label}
    </span>
  )
}

function DaysOfStockBar({ days, maxDays = 7 }: { days: number; maxDays?: number }) {
  if (days === 999) return <span className="text-xs text-muted-foreground">∞</span>
  const pct = Math.min(100, (days / maxDays) * 100)
  const color = days <= 1 ? 'bg-red-500' : days <= 2 ? 'bg-orange-500' : days <= 3 ? 'bg-yellow-500' : 'bg-green-500'
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 bg-secondary rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className={cn(
        'text-xs font-medium',
        days <= 1 ? 'text-red-400' : days <= 2 ? 'text-orange-400' : days <= 3 ? 'text-yellow-400' : 'text-green-400'
      )}>
        {days}日
      </span>
    </div>
  )
}

function ConfidenceIndicator({ confidence, lastCountedAt }: { confidence: number | null; lastCountedAt: string | null }) {
  if (confidence === null) return null
  const ageDays = lastCountedAt ? (Date.now() - new Date(lastCountedAt).getTime()) / 86_400_000 : 0
  const staleFactor = Math.max(0, 1 - ageDays * 0.1)
  const effective = confidence * staleFactor
  const color = effective >= 0.7 ? 'bg-green-400' : effective >= 0.4 ? 'bg-yellow-400' : 'bg-red-400'
  const label = `在庫精度 ${Math.round(effective * 100)}%`
  return (
    <span title={label} className={cn('inline-block w-2 h-2 rounded-full', color)} />
  )
}

function SuggestionRow({ row }: { row: OrderSuggestionRow }) {
  const isShortage = row.status === 'shortage'
  const isExcess = row.status === 'excess'
  const urgencyCfg = URGENCY_CONFIG[row.urgency]

  return (
    <div className={cn(
      'px-5 py-4',
      row.urgency === 'critical' && 'bg-red-500/5',
      row.urgency === 'high' && 'bg-orange-500/5',
    )}>
      {/* Top row */}
      <div className="flex items-start gap-3">
        {/* Urgency dot */}
        <div className={cn('w-2 h-2 rounded-full mt-1.5 flex-shrink-0', urgencyCfg.dotClass)} />

        <div className="flex-1 min-w-0">
          {/* Product name + badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <ConfidenceIndicator
                confidence={row.balance_confidence}
                lastCountedAt={row.last_counted_at}
              />
              <p className={cn(
                'text-sm font-medium',
                isShortage ? 'text-red-300' : isExcess ? 'text-blue-300' : 'text-foreground'
              )}>
                {row.product_name}
              </p>
            </div>
            <UrgencyBadge urgency={row.urgency} />
            {row.next_delivery_date && (
              <span className="text-[10px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                <Truck className="w-2.5 h-2.5" />
                入荷 {formatDate(row.next_delivery_date)}
              </span>
            )}
          </div>

          {/* Location + last counted */}
          <div className="flex items-center gap-3 mt-0.5">
            <p className="text-xs text-muted-foreground">{row.storage_location_name ?? '場所未設定'}</p>
            {row.last_counted_at && (
              <p className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                <Clock className="w-2.5 h-2.5" />
                計測: {formatDate(row.last_counted_at)}
              </p>
            )}
          </div>

          {/* Days of stock bar */}
          <div className="mt-2">
            <p className="text-[10px] text-muted-foreground mb-1">在庫日数</p>
            <DaysOfStockBar days={row.days_of_stock} />
          </div>
        </div>

        {/* Right stats */}
        <div className="flex-shrink-0 text-right space-y-1 min-w-[120px]">
          <div>
            <p className="text-[10px] text-muted-foreground">現在 / 安全</p>
            <p className={cn('text-sm font-semibold', isShortage ? 'text-red-400' : 'text-foreground')}>
              {row.current_quantity}
              <span className="text-xs font-normal text-muted-foreground">/{row.safety_stock}{row.unit}</span>
            </p>
          </div>
          {row.incoming_quantity > 0 && (
            <div>
              <p className="text-[10px] text-muted-foreground">入荷予定</p>
              <p className="text-xs font-medium text-blue-400">+{row.incoming_quantity}{row.unit}</p>
            </div>
          )}
          <div>
            <p className="text-[10px] text-muted-foreground">発注推奨</p>
            <p className={cn(
              'text-base font-bold',
              isShortage ? 'text-red-400' : 'text-foreground'
            )}>
              {row.recommended_quantity > 0 ? `+${row.recommended_quantity}${row.unit}` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Detail row */}
      <div className="hidden md:flex items-center gap-6 mt-3 pt-2 border-t border-border/40 text-xs text-muted-foreground">
        <span>2日消費予測: <strong className="text-foreground">{row.forecast_consumption_2days}{row.unit}</strong></span>
        <span>安全在庫: <strong className="text-foreground">{row.safety_stock}{row.unit}</strong></span>
        <span>入荷予定: <strong className="text-foreground">{row.incoming_quantity}{row.unit}</strong></span>
        <span className="ml-auto text-[10px]">
          推奨 = max(0, {row.forecast_consumption_2days} + {row.safety_stock} − {row.current_quantity} − {row.incoming_quantity})
          = <strong className={isShortage ? 'text-red-400' : 'text-foreground'}>{row.recommended_quantity}{row.unit}</strong>
        </span>
      </div>
    </div>
  )
}

export function OrderSuggestionsContent({ suggestions }: Props) {
  const critical = suggestions.filter((s) => s.urgency === 'critical')
  const high = suggestions.filter((s) => s.urgency === 'high')
  const needsOrder = suggestions.filter((s) => s.recommended_quantity > 0)
  const okOrExcess = suggestions.filter((s) => s.recommended_quantity === 0)

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="発注提案"
        description="2日分の消費予測と安全在庫に基づく発注推奨量"
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">全商品</p>
            <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
              <Package className="w-4 h-4 text-muted-foreground" />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-foreground">{suggestions.length}</span>
            <span className="text-sm text-muted-foreground">品</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">緊急</p>
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', critical.length > 0 ? 'bg-red-500/10' : 'bg-secondary')}>
              <AlertTriangle className={cn('w-4 h-4', critical.length > 0 ? 'text-red-400' : 'text-muted-foreground')} />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className={cn('text-2xl font-bold', critical.length > 0 ? 'text-red-400' : 'text-foreground')}>{critical.length}</span>
            <span className="text-sm text-muted-foreground">品</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">要発注</p>
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', high.length > 0 ? 'bg-orange-500/10' : 'bg-secondary')}>
              <AlertTriangle className={cn('w-4 h-4', high.length > 0 ? 'text-orange-400' : 'text-muted-foreground')} />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className={cn('text-2xl font-bold', high.length > 0 ? 'text-orange-400' : 'text-foreground')}>{high.length}</span>
            <span className="text-sm text-muted-foreground">品</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">適正在庫</p>
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-green-400">{okOrExcess.length}</span>
            <span className="text-sm text-muted-foreground">品</span>
          </div>
        </div>
      </div>

      {/* Formula note */}
      <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-secondary/50 border border-border">
        <Lightbulb className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground">
          発注推奨 = max(0, 2日消費予測 + 安全在庫 − 現在在庫 − 入荷予定)。消費予測はメニュー食材構成×デモ売上データに基づきます。●は在庫精度（AI信頼度×鮮度）を表します。
        </p>
      </div>

      {/* Empty state */}
      {suggestions.length === 0 && (
        <div className="bg-card border border-border rounded-xl py-16 text-center">
          <Lightbulb className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">発注提案データがありません</p>
          <p className="text-xs text-muted-foreground">在庫データを登録してください</p>
        </div>
      )}

      {/* Needs order section */}
      {needsOrder.length > 0 && (
        <div className="bg-card border border-red-500/20 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border">
            <h3 className="text-sm font-semibold text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              発注推奨商品 ({needsOrder.length}品)
            </h3>
          </div>
          <div className="divide-y divide-border/50">
            {needsOrder.map((row) => (
              <SuggestionRow key={row.product_id} row={row} />
            ))}
          </div>
        </div>
      )}

      {/* OK + excess section */}
      {okOrExcess.length > 0 && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
              その他商品 ({okOrExcess.length}品)
            </h3>
          </div>
          <div className="divide-y divide-border/50">
            {okOrExcess.map((row) => (
              <SuggestionRow key={row.product_id} row={row} />
            ))}
          </div>
        </div>
      )}

      {/* Excess warning */}
      {suggestions.some((s) => s.status === 'excess') && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
          <TrendingUp className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-blue-300">
            <strong>過剰在庫あり:</strong> 安全在庫の3倍以上かつ2日消費量が少ない商品があります。発注を見直してください。
          </p>
        </div>
      )}
    </div>
  )
}
