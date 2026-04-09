'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { getStorageTypeConfig } from '@/lib/utils/inventory'
import { formatDate } from '@/lib/utils/format'
import type { InventoryBalance, StorageLocation } from '@/lib/types'
import {
  Boxes,
  AlertTriangle,
  Camera,
  ArrowRight,
  CheckCircle2,
  Thermometer,
  Package,
  Archive,
  Wind,
  Lightbulb,
  Clock,
} from 'lucide-react'

interface Props {
  balances: InventoryBalance[]
  locations: StorageLocation[]
  pendingSnapshotCount: number
}

function LocationIcon({ type, className }: { type: string; className?: string }) {
  const props = { className: cn('w-4 h-4', className) }
  if (type === 'refrigerator') return <Thermometer {...props} />
  if (type === 'freezer') return <Wind {...props} />
  if (type === 'dry_storage') return <Archive {...props} />
  return <Package {...props} />
}

function StockBar({ quantity, safety }: { quantity: number; safety: number }) {
  if (safety <= 0) return null
  const pct = Math.min(100, (quantity / safety) * 100)
  const color = quantity < safety ? 'bg-red-500' : quantity < safety * 1.5 ? 'bg-yellow-500' : 'bg-green-500'
  return (
    <div className="w-full h-1 bg-secondary rounded-full overflow-hidden mt-1">
      <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

function ConfidenceDot({ confidence, lastCountedAt }: { confidence: number | null; lastCountedAt: string | null }) {
  // Staleness: reduce effective confidence by 10% per day since last count
  const ageMs = lastCountedAt ? Date.now() - new Date(lastCountedAt).getTime() : null
  const ageDays = ageMs !== null ? ageMs / 86_400_000 : null
  const staleFactor = ageDays !== null ? Math.max(0, 1 - ageDays * 0.1) : 1

  const effective = confidence !== null ? confidence * staleFactor : null

  const title =
    effective === null
      ? '手動設定（信頼度不明）'
      : `信頼度 ${Math.round(effective * 100)}%${ageDays !== null ? `（${Math.round(ageDays)}日前に計測）` : ''}`

  const dotClass =
    effective === null ? 'bg-muted-foreground'
    : effective >= 0.7 ? 'bg-green-400'
    : effective >= 0.4 ? 'bg-yellow-400'
    : 'bg-red-400'

  return (
    <span title={title} className={cn('inline-block w-2 h-2 rounded-full flex-shrink-0', dotClass)} />
  )
}

export function InventoryContent({ balances, locations, pendingSnapshotCount }: Props) {
  const belowSafety = balances.filter((b) => Number(b.quantity) < Number(b.safety_stock))
  const lastUpdated = balances.length > 0
    ? balances.reduce((a, b) => a.updated_at > b.updated_at ? a : b).updated_at
    : null

  // Group balances by storage_location_id
  const byLocation = new Map<string | null, InventoryBalance[]>()
  for (const b of balances) {
    const key = b.storage_location_id ?? '__none'
    if (!byLocation.has(key)) byLocation.set(key, [])
    byLocation.get(key)!.push(b)
  }

  const statCards = [
    {
      label: '追跡中商品',
      value: balances.length,
      unit: '品',
      icon: Boxes,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
    },
    {
      label: '安全在庫割れ',
      value: belowSafety.length,
      unit: '品',
      icon: AlertTriangle,
      color: belowSafety.length > 0 ? 'text-red-400' : 'text-green-400',
      bg: belowSafety.length > 0 ? 'bg-red-500/10' : 'bg-green-500/10',
    },
    {
      label: '未確定スナップ',
      value: pendingSnapshotCount,
      unit: '件',
      icon: Camera,
      color: pendingSnapshotCount > 0 ? 'text-yellow-400' : 'text-green-400',
      bg: pendingSnapshotCount > 0 ? 'bg-yellow-500/10' : 'bg-green-500/10',
    },
    {
      label: '最終更新',
      value: lastUpdated ? formatDate(lastUpdated) : '—',
      unit: '',
      icon: CheckCircle2,
      color: 'text-muted-foreground',
      bg: 'bg-secondary',
    },
  ]

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="在庫管理"
        description="保管場所ごとの現在在庫を確認します"
        action={
          <div className="flex gap-2">
            <Link href="/inventory/snapshots">
              <Button variant="outline" size="sm" className="gap-1.5">
                <Camera className="w-3.5 h-3.5" />
                スナップショット
                {pendingSnapshotCount > 0 && (
                  <span className="ml-1 w-4 h-4 rounded-full bg-yellow-500 text-[10px] font-bold text-black flex items-center justify-center">
                    {pendingSnapshotCount}
                  </span>
                )}
              </Button>
            </Link>
            <Link href="/order-suggestions">
              <Button size="sm" className="gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                発注提案
              </Button>
            </Link>
          </div>
        }
      />

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="stat-card">
            <div className="flex items-start justify-between mb-3">
              <p className="text-xs text-muted-foreground font-medium">{card.label}</p>
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', card.bg)}>
                <card.icon className={cn('w-4 h-4', card.color)} />
              </div>
            </div>
            <div className="flex items-baseline gap-1">
              <span className={cn('text-2xl font-bold', card.color)}>{card.value}</span>
              {card.unit && <span className="text-sm text-muted-foreground">{card.unit}</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Pending Snapshots Banner */}
      {pendingSnapshotCount > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
          <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0" />
          <p className="text-sm text-yellow-300 flex-1">
            <span className="font-semibold">{pendingSnapshotCount}件</span>のスナップショットが未確定です。確定すると在庫が更新されます。
          </p>
          <Link href="/inventory/snapshots">
            <Button size="sm" variant="outline" className="gap-1 h-7 text-xs border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10">
              確定する <ArrowRight className="w-3 h-3" />
            </Button>
          </Link>
        </div>
      )}

      {/* Empty state */}
      {balances.length === 0 && (
        <div className="bg-card border border-border rounded-xl py-16 text-center">
          <Boxes className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">在庫データがありません</p>
          <p className="text-xs text-muted-foreground mb-4">スナップショットを撮影してAI解析を行うか、手動で在庫を登録してください</p>
          <Link href="/inventory/snapshots">
            <Button size="sm" className="gap-1.5">
              <Camera className="w-3.5 h-3.5" />
              スナップショットへ
            </Button>
          </Link>
        </div>
      )}

      {/* Storage location cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {locations.map((loc) => {
          const locBalances = byLocation.get(loc.id) ?? []
          if (locBalances.length === 0) return null
          const cfg = getStorageTypeConfig(loc.type)
          const belowInLoc = locBalances.filter((b) => Number(b.quantity) < Number(b.safety_stock))

          return (
            <div key={loc.id} className={cn(
              'bg-card border rounded-xl overflow-hidden',
              belowInLoc.length > 0 ? 'border-red-500/30' : 'border-border'
            )}>
              {/* Location header */}
              <div className={cn('flex items-center gap-3 px-5 py-3.5 border-b border-border', cfg.bgClass)}>
                <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', cfg.bgClass, 'border', cfg.borderClass)}>
                  <LocationIcon type={loc.type} className={cfg.colorClass} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{loc.name}</p>
                  <p className="text-xs text-muted-foreground">{cfg.label}{loc.zone ? ` · ${loc.zone}` : ''}</p>
                </div>
                {belowInLoc.length > 0 && (
                  <span className="text-xs font-medium text-red-400 bg-red-500/15 px-2 py-0.5 rounded-md">
                    {belowInLoc.length}品不足
                  </span>
                )}
              </div>

              {/* Products */}
              <div className="divide-y divide-border/50">
                {locBalances.map((balance) => {
                  const qty = Number(balance.quantity)
                  const safety = Number(balance.safety_stock)
                  const isLow = qty < safety
                  const isOut = qty <= 0

                  return (
                    <div key={balance.id} className={cn(
                      'flex items-center gap-3 px-5 py-3',
                      isLow && 'bg-red-500/5'
                    )}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <ConfidenceDot
                            confidence={balance.confidence ?? null}
                            lastCountedAt={balance.last_counted_at ?? null}
                          />
                          <p className={cn('text-sm font-medium', isLow ? 'text-red-300' : 'text-foreground')}>
                            {balance.product?.internal_name ?? '—'}
                          </p>
                          {isOut && (
                            <span className="text-[10px] font-bold text-red-400 bg-red-500/15 px-1.5 py-0.5 rounded">在庫なし</span>
                          )}
                          {!isOut && isLow && (
                            <AlertTriangle className="w-3 h-3 text-red-400" />
                          )}
                        </div>
                        <StockBar quantity={qty} safety={safety} />
                        {balance.last_counted_at && (
                          <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />
                            {formatDate(balance.last_counted_at)}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className={cn('text-sm font-semibold', isLow ? 'text-red-400' : 'text-foreground')}>
                          {qty}<span className="text-xs font-normal text-muted-foreground ml-0.5">{balance.unit}</span>
                        </p>
                        {safety > 0 && (
                          <p className="text-[11px] text-muted-foreground">安全: {safety}{balance.unit}</p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Below safety stock summary */}
      {belowSafety.length > 0 && (
        <div className="bg-card border border-red-500/20 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
            <h3 className="text-sm font-semibold text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              安全在庫割れ商品 ({belowSafety.length}品)
            </h3>
            <Link href="/order-suggestions">
              <Button variant="ghost" size="sm" className="text-xs gap-1 h-7 text-red-400 hover:text-red-300">
                発注提案を見る <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
          <div className="divide-y divide-border/50">
            {belowSafety.map((b) => (
              <div key={b.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">{b.product?.internal_name ?? '—'}</p>
                  <p className="text-xs text-muted-foreground">{b.storage_location?.name ?? '場所未設定'}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-red-400">{Number(b.quantity)}{b.unit}</p>
                  <p className="text-xs text-muted-foreground">/ 安全: {Number(b.safety_stock)}{b.unit}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
