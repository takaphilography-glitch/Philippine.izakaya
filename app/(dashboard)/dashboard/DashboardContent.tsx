'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PageHeader } from '@/components/shared/PageHeader'
import type { DashboardStats } from '@/lib/types'
import {
  Package,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
} from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils/format'

interface Props {
  stats: DashboardStats
  totalOrders: number
  today: string
}

const statCards = (stats: DashboardStats) => [
  {
    label: '今日の納品予定',
    value: stats.totalToday,
    icon: Package,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    description: '件',
  },
  {
    label: '未確認',
    value: stats.pending,
    icon: Clock,
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10',
    description: '件',
  },
  {
    label: '一致確認済',
    value: stats.matched,
    icon: CheckCircle2,
    color: 'text-green-400',
    bg: 'bg-green-500/10',
    description: '件',
  },
  {
    label: '差異あり',
    value: stats.withIssues,
    icon: AlertTriangle,
    color: 'text-red-400',
    bg: 'bg-red-500/10',
    description: '件',
  },
]

export function DashboardContent({ stats, totalOrders, today }: Props) {
  const cards = statCards(stats)
  const todayDisplay = formatDate(today)

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title="ダッシュボード"
        description={`${todayDisplay} の納品状況`}
        action={
          <Link href="/delivery">
            <Button size="sm" className="gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5" />
              納品確認を開始
            </Button>
          </Link>
        }
      />

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div key={card.label} className="stat-card">
            <div className="flex items-start justify-between mb-3">
              <p className="text-xs text-muted-foreground font-medium">{card.label}</p>
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', card.bg)}>
                <card.icon className={cn('w-4 h-4', card.color)} />
              </div>
            </div>
            <div className="flex items-baseline gap-1">
              <span className={cn('text-3xl font-bold', card.color)}>{card.value}</span>
              <span className="text-sm text-muted-foreground">{card.description}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Supplier Summary */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold">発注先別 件数</h3>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </div>

          {stats.bySupplier.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">今日の発注はありません</p>
          ) : (
            <div className="space-y-3">
              {stats.bySupplier.map((s) => (
                <div key={s.supplier_name} className="flex items-center justify-between">
                  <span className="text-sm text-foreground">{s.supplier_name}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.min(100, (s.count / Math.max(stats.totalToday, 1)) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground w-6 text-right">{s.count}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Progress Overview */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold">進捗状況</h3>
          </div>

          <div className="space-y-3">
            {[
              { label: '一致', value: stats.matched, color: 'bg-green-500', status: 'matched' },
              { label: '未確認', value: stats.pending, color: 'bg-yellow-500', status: 'pending' },
              { label: '差異', value: stats.withIssues, color: 'bg-red-500', status: 'shortage' },
            ].map((item) => {
              const pct = stats.totalToday > 0 ? Math.round((item.value / stats.totalToday) * 100) : 0
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                    <span>{item.label}</span>
                    <span>{item.value}件 ({pct}%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all', item.color)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}

            {stats.totalToday === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">データなし</p>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-semibold mb-4">クイックアクション</h3>
          <div className="space-y-2">
            {[
              { label: '発注を手動登録', href: '/orders?action=new', icon: '📋' },
              { label: 'CSVをインポート', href: '/orders?action=import', icon: '📤' },
              { label: '未確認を確認する', href: '/delivery', icon: '✅' },
              { label: '発注先を管理', href: '/suppliers', icon: '🏪' },
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors text-sm text-foreground"
              >
                <span className="text-base">{action.icon}</span>
                <span>{action.label}</span>
                <ArrowRight className="w-3.5 h-3.5 ml-auto text-muted-foreground" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Differences Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold">直近の差異一覧</h3>
          <Link href="/orders?status=shortage">
            <Button variant="ghost" size="sm" className="text-xs gap-1 h-7">
              すべて見る <ArrowRight className="w-3 h-3" />
            </Button>
          </Link>
        </div>

        {stats.recentDifferences.length === 0 ? (
          <div className="py-12 text-center">
            <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">差異はありません。すべて一致しています。</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="text-xs text-muted-foreground font-medium pl-5">商品名</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">発注先</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">発注数</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">納品数</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">差異</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">ステータス</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.recentDifferences.map((row, i) => (
                <TableRow key={i} className="border-b border-border/50 hover:bg-secondary/30">
                  <TableCell className="pl-5 py-3">
                    <span className="text-sm font-medium text-foreground">{row.product_name}</span>
                  </TableCell>
                  <TableCell className="py-3 text-sm text-muted-foreground">{row.supplier_name}</TableCell>
                  <TableCell className="py-3 text-sm text-right">{row.ordered_quantity}{row.unit}</TableCell>
                  <TableCell className="py-3 text-sm text-right">
                    {row.delivered_quantity != null ? `${row.delivered_quantity}${row.unit}` : '—'}
                  </TableCell>
                  <TableCell className="py-3 text-sm text-right">
                    {row.difference != null ? (
                      <span className={cn(
                        'font-medium',
                        row.difference < 0 ? 'text-red-400' : row.difference > 0 ? 'text-orange-400' : 'text-green-400'
                      )}>
                        {row.difference > 0 ? '+' : ''}{row.difference}{row.unit}
                      </span>
                    ) : '—'}
                  </TableCell>
                  <TableCell className="py-3">
                    <StatusBadge status={row.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}

// Import fix
import { ClipboardCheck } from 'lucide-react'
