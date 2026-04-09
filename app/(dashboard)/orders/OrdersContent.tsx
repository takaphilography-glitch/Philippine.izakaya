'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { OrderListRow, Supplier } from '@/lib/types'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { CsvImportDialog } from './CsvImportDialog'
import { ManualOrderDialog } from './ManualOrderDialog'
import { formatDate } from '@/lib/utils/format'
import { Package, Search, Upload, Plus, Camera, ExternalLink } from 'lucide-react'

interface Props {
  rows: OrderListRow[]
  suppliers: Supplier[]
  filters: { date: string; supplier: string; status: string; q: string }
  openAction: string
}

export function OrdersContent({ rows, suppliers, filters, openAction }: Props) {
  const router = useRouter()
  const [csvOpen, setCsvOpen] = useState(openAction === 'import')
  const [manualOpen, setManualOpen] = useState(openAction === 'new')
  const [localQ, setLocalQ] = useState(filters.q)

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams()
    if (filters.date) params.set('date', filters.date)
    if (filters.supplier) params.set('supplier', filters.supplier)
    if (filters.status) params.set('status', filters.status)
    if (filters.q) params.set('q', filters.q)
    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    router.push(`/orders?${params.toString()}`)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    updateFilter('q', localQ)
  }

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title="統合発注一覧"
        description="全発注先の発注・納品データを一覧で管理"
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setCsvOpen(true)}>
              <Upload className="w-3.5 h-3.5" />
              CSV取込
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => setManualOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              手動登録
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <form onSubmit={handleSearch} className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="商品名・発注先で検索"
              value={localQ}
              onChange={(e) => setLocalQ(e.target.value)}
              className="pl-8 h-8 text-sm bg-secondary/50"
            />
          </form>

          <Input
            type="date"
            value={filters.date}
            onChange={(e) => updateFilter('date', e.target.value)}
            className="h-8 text-sm bg-secondary/50 w-36"
          />

          <Select
            value={filters.supplier || '__all__'}
            onValueChange={(v) => updateFilter('supplier', (v ?? '') === '__all__' ? '' : (v ?? ''))}
          >
            <SelectTrigger className="h-8 text-sm bg-secondary/50 w-36">
              <SelectValue placeholder="発注先" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">すべての発注先</SelectItem>
              {suppliers.map((s) => (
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

          {(filters.date || filters.supplier || filters.status || filters.q) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground"
              onClick={() => router.push('/orders')}
            >
              クリア
            </Button>
          )}

          <span className="ml-auto text-xs text-muted-foreground">
            {rows.length}件
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={Package}
            title="発注データがありません"
            description="CSV取込または手動登録でデータを追加してください"
            action={
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setCsvOpen(true)}>CSV取込</Button>
                <Button size="sm" onClick={() => setManualOpen(true)}>手動登録</Button>
              </div>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border hover:bg-transparent sticky top-0 bg-card">
                  <TableHead className="text-xs text-muted-foreground font-medium pl-5 w-[100px]">納品日</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium w-[120px]">発注先</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium">商品名</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium text-right w-[90px]">発注数</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium text-right w-[90px]">納品数</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium text-right w-[80px]">差異</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium w-[100px]">ステータス</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium w-[60px]">写真</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium w-[60px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, i) => (
                  <TableRow
                    key={i}
                    className="border-b border-border/40 hover:bg-secondary/20 transition-colors"
                  >
                    <TableCell className="pl-5 py-3">
                      <span className="text-xs text-muted-foreground">{formatDate(row.delivery_date)}</span>
                    </TableCell>
                    <TableCell className="py-3">
                      <span className="text-xs font-medium bg-secondary text-foreground px-2 py-0.5 rounded-md">
                        {row.supplier_name}
                      </span>
                    </TableCell>
                    <TableCell className="py-3">
                      <span className="text-sm font-medium text-foreground">{row.product_name}</span>
                      {row.order_reference_no && (
                        <span className="ml-2 text-xs text-muted-foreground">#{row.order_reference_no}</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 text-sm text-right font-medium">
                      {row.ordered_quantity}<span className="text-xs text-muted-foreground ml-0.5">{row.unit}</span>
                    </TableCell>
                    <TableCell className="py-3 text-sm text-right">
                      {row.delivered_quantity != null ? (
                        <span className="font-medium">
                          {row.delivered_quantity}<span className="text-xs text-muted-foreground ml-0.5">{row.unit}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 text-sm text-right">
                      {row.difference != null ? (
                        <span className={cn(
                          'font-medium',
                          row.difference < 0 ? 'text-red-400' :
                          row.difference > 0 ? 'text-orange-400' :
                          'text-green-400'
                        )}>
                          {row.difference > 0 ? '+' : ''}{row.difference}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3">
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="py-3">
                      {row.photo_count > 0 && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Camera className="w-3 h-3" />
                          {row.photo_count}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="py-3">
                      {row.delivery_id ? (
                        <Link href={`/delivery/${row.delivery_id}`}>
                          <Button variant="ghost" size="icon" className="w-7 h-7">
                            <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
                          </Button>
                        </Link>
                      ) : (
                        <Link href={`/delivery?order=${row.purchase_order_id}`}>
                          <Button variant="ghost" size="icon" className="w-7 h-7">
                            <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
                          </Button>
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <CsvImportDialog open={csvOpen} onOpenChange={setCsvOpen} suppliers={suppliers} />
      <ManualOrderDialog open={manualOpen} onOpenChange={setManualOpen} suppliers={suppliers} />
    </div>
  )
}
