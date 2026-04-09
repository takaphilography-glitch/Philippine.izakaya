'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { formatDate } from '@/lib/utils/format'
import { IZAKAYA_COST_THRESHOLDS } from '@/lib/utils/cost'
import type { IzakayaCostStatus } from '@/lib/utils/cost'
import {
  UtensilsCrossed,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Info,
} from 'lucide-react'

// ----------------------------------------------------------------
// Types
// ----------------------------------------------------------------
interface IngredientRow {
  product_id: string
  product_name: string
  quantity: number
  unit: string
  unit_cost: number
  has_price: boolean
}

export interface IzakayaDishRow {
  id: string
  name: string
  category: string
  sale_price: number
  cost_per_dish: number
  food_cost_ratio: number
  gross_profit: number
  status: IzakayaCostStatus
  is_active: boolean
  updated_at: string
  ingredients: IngredientRow[]
}

interface Props {
  dishes: IzakayaDishRow[]
}

// ----------------------------------------------------------------
// Status helpers
// ----------------------------------------------------------------
const STATUS_CONFIG: Record<IzakayaCostStatus, { colorClass: string; bgClass: string; borderClass: string; icon: typeof CheckCircle2 }> = {
  '健全': { colorClass: 'text-green-400',  bgClass: 'bg-green-500/15',  borderClass: 'border-green-500/20',  icon: CheckCircle2 },
  '注意': { colorClass: 'text-yellow-400', bgClass: 'bg-yellow-500/15', borderClass: 'border-yellow-500/20', icon: AlertTriangle },
  '危険': { colorClass: 'text-red-400',    bgClass: 'bg-red-500/15',    borderClass: 'border-red-500/20',    icon: AlertTriangle },
}

function StatusBadge({ status }: { status: IzakayaCostStatus }) {
  const cfg = STATUS_CONFIG[status]
  return (
    <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 w-fit', cfg.colorClass, cfg.bgClass)}>
      <cfg.icon className="w-3 h-3" />
      {status}
    </span>
  )
}

function CostRatioBar({ ratio }: { ratio: number }) {
  const pct = Math.min(100, ratio)
  const okPct = IZAKAYA_COST_THRESHOLDS.ok
  const cautionPct = IZAKAYA_COST_THRESHOLDS.caution
  const color = ratio < okPct ? 'bg-green-500' : ratio < cautionPct ? 'bg-yellow-500' : 'bg-red-500'
  return (
    <div className="flex items-center gap-2">
      <div className="relative w-24 h-2 bg-secondary rounded-full overflow-hidden">
        {/* OK threshold marker */}
        <div className="absolute top-0 bottom-0 w-px bg-green-500/40" style={{ left: `${okPct}%` }} />
        {/* Caution threshold marker */}
        <div className="absolute top-0 bottom-0 w-px bg-red-500/40" style={{ left: `${Math.min(100, cautionPct)}%` }} />
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className={cn(
        'text-sm font-bold tabular-nums',
        ratio < okPct ? 'text-green-400' : ratio < cautionPct ? 'text-yellow-400' : 'text-red-400'
      )}>
        {ratio.toFixed(1)}%
      </span>
    </div>
  )
}

// ----------------------------------------------------------------
// Ingredient breakdown row
// ----------------------------------------------------------------
function IngredientTable({ ingredients }: { ingredients: IngredientRow[] }) {
  const total = ingredients.reduce((s, r) => s + r.quantity * r.unit_cost, 0)
  return (
    <div className="mt-3 rounded-lg overflow-hidden border border-border/50">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-secondary/50">
            <th className="text-left px-3 py-2 text-muted-foreground font-medium">食材</th>
            <th className="text-right px-3 py-2 text-muted-foreground font-medium">使用量</th>
            <th className="text-right px-3 py-2 text-muted-foreground font-medium">単価</th>
            <th className="text-right px-3 py-2 text-muted-foreground font-medium">小計</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {ingredients.map((ing, i) => {
            const subtotal = ing.quantity * ing.unit_cost
            return (
              <tr key={i} className={cn(!ing.has_price && 'opacity-50')}>
                <td className="px-3 py-2 text-foreground">
                  {ing.product_name}
                  {!ing.has_price && <span className="ml-1 text-yellow-400 text-[10px]">価格未設定</span>}
                </td>
                <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                  {ing.quantity}{ing.unit}
                </td>
                <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                  ₱{ing.unit_cost.toFixed(2)}/{ing.unit}
                </td>
                <td className="px-3 py-2 text-right font-medium text-foreground tabular-nums">
                  ₱{subtotal.toFixed(2)}
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="bg-secondary/30 border-t border-border">
            <td colSpan={3} className="px-3 py-2 text-xs font-semibold text-foreground">合計原価</td>
            <td className="px-3 py-2 text-right text-sm font-bold text-foreground tabular-nums">
              ₱{total.toFixed(2)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

// ----------------------------------------------------------------
// Table row with expandable ingredients
// ----------------------------------------------------------------
function DishTableRow({ dish }: { dish: IzakayaDishRow }) {
  const [expanded, setExpanded] = useState(false)
  const cfg = STATUS_CONFIG[dish.status]

  // Top 3 ingredients by subtotal cost
  const keyIngredients = [...dish.ingredients]
    .filter((i) => i.product_name !== '調味料・油調整費')
    .sort((a, b) => b.quantity * b.unit_cost - a.quantity * a.unit_cost)
    .slice(0, 3)
    .map((i) => i.product_name)
    .join('・')

  return (
    <>
      <tr
        className={cn(
          'cursor-pointer hover:bg-secondary/30 transition-colors border-t border-border/50',
          expanded && 'bg-secondary/20'
        )}
        onClick={() => setExpanded((v) => !v)}
      >
        {/* Menu name */}
        <td className="px-5 py-4">
          <div className="flex items-center gap-2">
            {expanded ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
            <div>
              <p className="text-sm font-semibold text-foreground">{dish.name}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">居酒屋メニュー</p>
            </div>
          </div>
        </td>

        {/* Key ingredients */}
        <td className="px-4 py-4 hidden md:table-cell">
          <p className="text-xs text-muted-foreground">{keyIngredients || '—'}</p>
        </td>

        {/* Cost per dish */}
        <td className="px-4 py-4 text-right">
          <p className="text-sm font-semibold text-foreground tabular-nums">₱{dish.cost_per_dish.toFixed(2)}</p>
        </td>

        {/* Selling price */}
        <td className="px-4 py-4 text-right hidden sm:table-cell">
          <p className="text-sm text-muted-foreground tabular-nums">₱{dish.sale_price.toFixed(0)}</p>
        </td>

        {/* Food cost ratio */}
        <td className="px-4 py-4">
          <CostRatioBar ratio={dish.food_cost_ratio} />
        </td>

        {/* Gross profit */}
        <td className="px-4 py-4 text-right hidden lg:table-cell">
          <p className="text-sm font-medium text-green-400 tabular-nums">₱{dish.gross_profit.toFixed(2)}</p>
        </td>

        {/* Status */}
        <td className="px-4 py-4">
          <StatusBadge status={dish.status} />
        </td>

        {/* Updated at */}
        <td className="px-4 py-4 hidden xl:table-cell">
          <p className="text-xs text-muted-foreground">{formatDate(dish.updated_at)}</p>
        </td>
      </tr>

      {/* Expanded ingredient breakdown */}
      {expanded && (
        <tr className={cn('border-t border-border/30', cfg.bgClass)}>
          <td colSpan={8} className="px-5 pb-4 pt-0">
            <div className="flex items-start gap-2 pt-3">
              <div className={cn('w-0.5 self-stretch rounded-full flex-shrink-0', cfg.borderClass.replace('border-', 'bg-').replace('/20', '/50'))} />
              <div className="flex-1">
                <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                  <UtensilsCrossed className="w-3 h-3" />
                  食材明細（1食分）
                </p>
                <IngredientTable ingredients={dish.ingredients} />
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

// ----------------------------------------------------------------
// Main content
// ----------------------------------------------------------------
export function SampleIzakayaContent({ dishes }: Props) {
  const activeDishes = dishes.filter((d) => d.is_active)
  const avgRatio = activeDishes.length > 0
    ? activeDishes.reduce((s, d) => s + d.food_cost_ratio, 0) / activeDishes.length
    : 0

  const highest = activeDishes.length > 0
    ? activeDishes.reduce((a, b) => a.food_cost_ratio > b.food_cost_ratio ? a : b)
    : null
  const lowest = activeDishes.length > 0
    ? activeDishes.reduce((a, b) => a.food_cost_ratio < b.food_cost_ratio ? a : b)
    : null

  const countByStatus = {
    '健全': activeDishes.filter((d) => d.status === '健全').length,
    '注意': activeDishes.filter((d) => d.status === '注意').length,
    '危険': activeDishes.filter((d) => d.status === '危険').length,
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title="居酒屋サンプル原価"
        description="和食居酒屋メニューのフィリピン仕入価格ベース原価シミュレーション"
      />

      {/* Demo banner */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-300">
          <strong>サンプルデータ</strong> — フィリピン（マニラ）の市場価格を前提とした仮定レシピです。
          実店舗のレシピ・仕入価格に差し替えることで実運用に移行できます。
          原価率しきい値: <strong>健全 &lt;{IZAKAYA_COST_THRESHOLDS.ok}%</strong> / <strong>注意 {IZAKAYA_COST_THRESHOLDS.ok}–{IZAKAYA_COST_THRESHOLDS.caution - 1}%</strong> / <strong>危険 ≥{IZAKAYA_COST_THRESHOLDS.caution}%</strong>
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Menu count */}
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">サンプルメニュー数</p>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <UtensilsCrossed className="w-4 h-4 text-blue-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-foreground">{activeDishes.length}</span>
            <span className="text-sm text-muted-foreground">品</span>
          </div>
          <div className="flex gap-2 mt-2 text-[10px]">
            <span className="text-green-400">健全{countByStatus['健全']}</span>
            <span className="text-yellow-400">注意{countByStatus['注意']}</span>
            {countByStatus['危険'] > 0 && <span className="text-red-400">危険{countByStatus['危険']}</span>}
          </div>
        </div>

        {/* Average cost ratio */}
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">平均原価率</p>
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center',
              avgRatio < IZAKAYA_COST_THRESHOLDS.ok ? 'bg-green-500/10' : avgRatio < IZAKAYA_COST_THRESHOLDS.caution ? 'bg-yellow-500/10' : 'bg-red-500/10'
            )}>
              <TrendingUp className={cn('w-4 h-4',
                avgRatio < IZAKAYA_COST_THRESHOLDS.ok ? 'text-green-400' : avgRatio < IZAKAYA_COST_THRESHOLDS.caution ? 'text-yellow-400' : 'text-red-400'
              )} />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className={cn('text-2xl font-bold',
              avgRatio < IZAKAYA_COST_THRESHOLDS.ok ? 'text-green-400' : avgRatio < IZAKAYA_COST_THRESHOLDS.caution ? 'text-yellow-400' : 'text-red-400'
            )}>
              {avgRatio.toFixed(1)}
            </span>
            <span className="text-sm text-muted-foreground">%</span>
          </div>
        </div>

        {/* Highest cost ratio */}
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">最高原価率</p>
            <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-red-400" />
            </div>
          </div>
          {highest ? (
            <>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-red-400">{highest.food_cost_ratio.toFixed(1)}</span>
                <span className="text-sm text-muted-foreground">%</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 truncate">{highest.name}</p>
            </>
          ) : (
            <span className="text-2xl font-bold text-muted-foreground">—</span>
          )}
        </div>

        {/* Lowest cost ratio */}
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">最低原価率</p>
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
              <TrendingDown className="w-4 h-4 text-green-400" />
            </div>
          </div>
          {lowest ? (
            <>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-green-400">{lowest.food_cost_ratio.toFixed(1)}</span>
                <span className="text-sm text-muted-foreground">%</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 truncate">{lowest.name}</p>
            </>
          ) : (
            <span className="text-2xl font-bold text-muted-foreground">—</span>
          )}
        </div>
      </div>

      {/* Menu table */}
      {dishes.length === 0 ? (
        <div className="bg-card border border-border rounded-xl py-16 text-center">
          <UtensilsCrossed className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">サンプルメニューがありません</p>
          <p className="text-xs text-muted-foreground">izakaya-sample-seed.sql を実行してください</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-primary" />
              サンプルメニュー一覧
              <span className="text-xs font-normal text-muted-foreground ml-1">行クリックで食材明細を展開</span>
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-secondary/30">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">メニュー名</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide hidden md:table-cell">主要食材</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">原価</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide hidden sm:table-cell">販売価格</th>
                  <th className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">原価率</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide hidden lg:table-cell">粗利</th>
                  <th className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">ステータス</th>
                  <th className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide hidden xl:table-cell">登録日</th>
                </tr>
              </thead>
              <tbody>
                {dishes.map((dish) => (
                  <DishTableRow key={dish.id} dish={dish} />
                ))}
              </tbody>

              {/* Footer totals */}
              {activeDishes.length > 0 && (
                <tfoot>
                  <tr className="border-t border-border bg-secondary/20">
                    <td className="px-5 py-3 text-xs font-semibold text-muted-foreground" colSpan={2}>
                      平均（{activeDishes.length}品）
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold text-foreground tabular-nums">
                      ₱{(activeDishes.reduce((s, d) => s + d.cost_per_dish, 0) / activeDishes.length).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-muted-foreground tabular-nums hidden sm:table-cell">
                      ₱{(activeDishes.reduce((s, d) => s + d.sale_price, 0) / activeDishes.length).toFixed(0)}
                    </td>
                    <td className="px-4 py-3">
                      <CostRatioBar ratio={avgRatio} />
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold text-green-400 tabular-nums hidden lg:table-cell">
                      ₱{(activeDishes.reduce((s, d) => s + d.gross_profit, 0) / activeDishes.length).toFixed(2)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
