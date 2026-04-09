'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { getCostRateLevel } from '@/lib/utils/cost'
import { formatCurrency, formatPercent, formatChangeRate, formatDate } from '@/lib/utils/format'
import type { MenuCostResult, PriceChangeRow, IngredientPrice } from '@/lib/types'
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  DollarSign,
  UtensilsCrossed,
  RefreshCw,
} from 'lucide-react'

interface Props {
  avgCostRate: number
  activeMenuCount: number
  highCostMenuCount: number
  priceUpdatesThisMonth: number
  topHighCostMenus: MenuCostResult[]
  topRisingIngredients: PriceChangeRow[]
  recentPriceUpdates: (IngredientPrice & { product?: { internal_name: string } | null })[]
}

function CostRateBadge({ rate }: { rate: number }) {
  const level = getCostRateLevel(rate)
  return (
    <span className={cn(
      'inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md',
      level === 'good' && 'bg-green-500/15 text-green-400',
      level === 'warning' && 'bg-yellow-500/15 text-yellow-400',
      level === 'danger' && 'bg-red-500/15 text-red-400',
    )}>
      {level === 'danger' && <AlertTriangle className="w-3 h-3" />}
      {level === 'warning' && <AlertTriangle className="w-3 h-3" />}
      {level === 'good' && <CheckCircle2 className="w-3 h-3" />}
      {formatPercent(rate)}
    </span>
  )
}

export function CostDashboardContent({
  avgCostRate,
  activeMenuCount,
  highCostMenuCount,
  priceUpdatesThisMonth,
  topHighCostMenus,
  topRisingIngredients,
  recentPriceUpdates,
}: Props) {
  const avgLevel = getCostRateLevel(avgCostRate)

  const statCards = [
    {
      label: '平均原価率',
      value: formatPercent(avgCostRate),
      icon: TrendingUp,
      color: avgLevel === 'good' ? 'text-green-400' : avgLevel === 'warning' ? 'text-yellow-400' : 'text-red-400',
      bg: avgLevel === 'good' ? 'bg-green-500/10' : avgLevel === 'warning' ? 'bg-yellow-500/10' : 'bg-red-500/10',
      sub: 'アクティブメニュー平均',
    },
    {
      label: 'アクティブメニュー',
      value: `${activeMenuCount}品`,
      icon: UtensilsCrossed,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
      sub: '提供中のメニュー',
    },
    {
      label: '要注意メニュー',
      value: `${highCostMenuCount}品`,
      icon: AlertTriangle,
      color: highCostMenuCount > 0 ? 'text-yellow-400' : 'text-green-400',
      bg: highCostMenuCount > 0 ? 'bg-yellow-500/10' : 'bg-green-500/10',
      sub: '原価率30%以上',
    },
    {
      label: '今月の価格更新',
      value: `${priceUpdatesThisMonth}件`,
      icon: RefreshCw,
      color: 'text-purple-400',
      bg: 'bg-purple-500/10',
      sub: '登録済み価格データ',
    },
  ]

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title="原価ダッシュボード"
        description="メニュー原価率と仕入価格の変動を管理します"
        action={
          <div className="flex gap-2">
            <Link href="/cost/prices">
              <Button variant="outline" size="sm" className="gap-1.5">
                <DollarSign className="w-3.5 h-3.5" />
                価格管理
              </Button>
            </Link>
            <Link href="/cost/menus">
              <Button size="sm" className="gap-1.5">
                <UtensilsCrossed className="w-3.5 h-3.5" />
                メニュー管理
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
            <div className="flex items-baseline gap-1 mb-1">
              <span className={cn('text-2xl font-bold', card.color)}>{card.value}</span>
            </div>
            <p className="text-[11px] text-muted-foreground">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Top High Cost Menus */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-400" />
              原価率 TOP5
            </h3>
            <Link href="/cost/menus">
              <Button variant="ghost" size="sm" className="text-xs gap-1 h-7">
                詳細 <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>

          {topHighCostMenus.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-7 h-7 text-green-400 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">メニューデータがありません</p>
            </div>
          ) : (
            <div className="divide-y divide-border/50">
              {topHighCostMenus.map((menu, i) => {
                const level = getCostRateLevel(menu.cost_rate)
                const barWidth = Math.min(100, menu.cost_rate * 2)
                return (
                  <div key={menu.menu_item_id} className="flex items-center gap-3 px-5 py-3.5">
                    <span className="text-xs text-muted-foreground w-4 font-medium">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-sm font-medium text-foreground truncate">{menu.name}</p>
                        <CostRateBadge rate={menu.cost_rate} />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full',
                              level === 'good' && 'bg-green-500',
                              level === 'warning' && 'bg-yellow-500',
                              level === 'danger' && 'bg-red-500',
                            )}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                          {formatCurrency(menu.total_cost)} / {formatCurrency(menu.sale_price)}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Top Rising Ingredients */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-400" />
              価格上昇 TOP5
            </h3>
            <Link href="/cost/prices">
              <Button variant="ghost" size="sm" className="text-xs gap-1 h-7">
                詳細 <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>

          {topRisingIngredients.length === 0 ? (
            <div className="py-10 text-center">
              <TrendingDown className="w-7 h-7 text-green-400 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">価格上昇データがありません</p>
            </div>
          ) : (
            <div className="divide-y divide-border/50">
              {topRisingIngredients.map((item, i) => (
                <div key={item.product_id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="text-xs text-muted-foreground w-4 font-medium">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-foreground truncate">{item.product_name}</p>
                      <span className={cn(
                        'text-xs font-semibold',
                        item.change_rate > 0 ? 'text-red-400' : 'text-green-400'
                      )}>
                        {formatChangeRate(item.change_rate)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatCurrency(item.prev_cost)}/{item.unit}
                      <span className="mx-1.5">→</span>
                      <span className="text-foreground font-medium">{formatCurrency(item.current_cost)}/{item.unit}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Price Updates */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-muted-foreground" />
            直近の価格更新
          </h3>
          <Link href="/cost/prices">
            <Button variant="ghost" size="sm" className="text-xs gap-1 h-7">
              すべて見る <ArrowRight className="w-3 h-3" />
            </Button>
          </Link>
        </div>

        {recentPriceUpdates.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">価格データがまだありません</p>
            <Link href="/cost/prices">
              <Button size="sm" className="mt-3">価格を登録する</Button>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {recentPriceUpdates.map((price) => (
              <div key={price.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {price.product?.internal_name ?? '—'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    適用日: {formatDate(price.effective_date)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-foreground">
                    {formatCurrency(Number(price.unit_cost))}<span className="text-muted-foreground font-normal text-xs">/{price.unit}</span>
                  </p>
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                    {price.source_type}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
