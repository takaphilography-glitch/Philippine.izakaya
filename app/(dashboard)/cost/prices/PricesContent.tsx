'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { calcPriceChangeRate } from '@/lib/utils/cost'
import { formatCurrency, formatChangeRate, formatDate, todayISO } from '@/lib/utils/format'
import type { Product, IngredientPrice, Supplier } from '@/lib/types'
import {
  Plus,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  Minus,
  Loader2,
} from 'lucide-react'

interface Props {
  products: Product[]
  prices: (IngredientPrice & {
    product?: { id: string; internal_name: string; category: string; default_unit: string } | null
    supplier?: { id: string; name: string } | null
  })[]
  suppliers: Pick<Supplier, 'id' | 'name' | 'category'>[]
}

interface ProductPriceGroup {
  product: Product
  latest: IngredientPrice | null
  previous: IngredientPrice | null
  history: IngredientPrice[]
  changeRate: number | null
}

// Group prices by product
function buildGroups(
  products: Product[],
  prices: IngredientPrice[]
): ProductPriceGroup[] {
  const byProduct = new Map<string, IngredientPrice[]>()
  for (const p of prices) {
    if (!byProduct.has(p.product_id)) byProduct.set(p.product_id, [])
    byProduct.get(p.product_id)!.push(p)
  }

  return products.map((product) => {
    const history = byProduct.get(product.id) ?? []
    const latest = history[0] ?? null
    const previous = history[1] ?? null
    const changeRate =
      latest && previous
        ? calcPriceChangeRate(Number(latest.unit_cost), Number(previous.unit_cost))
        : null
    return { product, latest, previous, history, changeRate }
  })
}

const INITIAL_FORM = {
  productId: '',
  supplierId: '',
  unitCost: '',
  unit: '',
  effectiveDate: todayISO(),
}

export function PricesContent({ products, prices, suppliers }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState(INITIAL_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')

  const groups = buildGroups(products, prices)

  const filtered = groups.filter((g) =>
    g.product.internal_name.toLowerCase().includes(search.toLowerCase()) ||
    g.product.category.toLowerCase().includes(search.toLowerCase())
  )

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }

  const handleProductChange = (productId: string) => {
    const product = products.find((p) => p.id === productId)
    setForm((f) => ({ ...f, productId, unit: product?.default_unit ?? '' }))
  }

  const handleSave = async () => {
    if (!form.productId) { setFormError('商品を選択してください'); return }
    if (!form.unitCost || isNaN(parseFloat(form.unitCost))) { setFormError('価格を正しく入力してください'); return }
    if (!form.unit) { setFormError('単位を入力してください'); return }
    if (!form.effectiveDate) { setFormError('適用日を入力してください'); return }

    setSaving(true)
    setFormError(null)

    // Get store_id from profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('store_id')
      .single()

    if (!profile) { setFormError('プロフィール取得エラー'); setSaving(false); return }

    const { error } = await supabase.from('ingredient_prices').insert({
      store_id: profile.store_id,
      product_id: form.productId,
      supplier_id: form.supplierId || null,
      unit_cost: parseFloat(form.unitCost),
      unit: form.unit,
      effective_date: form.effectiveDate,
      source_type: 'manual',
    })

    if (error) {
      setFormError(`保存失敗: ${error.message}`)
      setSaving(false)
      return
    }

    setSaving(false)
    setDialogOpen(false)
    setForm(INITIAL_FORM)
    router.refresh()
  }

  const openDialog = () => {
    setForm(INITIAL_FORM)
    setFormError(null)
    setDialogOpen(true)
  }

  // Unique product categories for group display
  const categories = Array.from(new Set(products.map((p) => p.category)))

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="価格管理"
        description="商品ごとの仕入価格履歴を管理します"
        action={
          <Button onClick={openDialog} size="sm" className="gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            価格を登録
          </Button>
        }
      />

      {/* Search */}
      <div className="flex items-center gap-3">
        <Input
          placeholder="商品名・カテゴリで検索..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs bg-secondary/50 text-sm"
        />
        <p className="text-xs text-muted-foreground">{filtered.length}件</p>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3 text-red-400" /> 価格上昇</span>
        <span className="flex items-center gap-1"><TrendingDown className="w-3 h-3 text-green-400" /> 価格下落</span>
        <span className="flex items-center gap-1"><Minus className="w-3 h-3" /> 変動なし</span>
      </div>

      {/* Categories */}
      {categories.map((cat) => {
        const catGroups = filtered.filter((g) => g.product.category === cat)
        if (catGroups.length === 0) return null
        return (
          <div key={cat} className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-border bg-secondary/20">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{cat}</h3>
            </div>

            <div className="divide-y divide-border/50">
              {catGroups.map(({ product, latest, previous, history, changeRate }) => {
                const expanded = expandedIds.has(product.id)
                return (
                  <div key={product.id}>
                    {/* Summary row */}
                    <div className="flex items-center gap-4 px-5 py-3.5">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{product.internal_name}</p>
                        {latest && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            更新日: {formatDate(latest.effective_date)}
                          </p>
                        )}
                      </div>

                      {/* Current price */}
                      <div className="text-right min-w-[100px]">
                        {latest ? (
                          <>
                            <p className="text-sm font-semibold text-foreground">
                              {formatCurrency(Number(latest.unit_cost))}
                              <span className="text-xs font-normal text-muted-foreground">/{latest.unit}</span>
                            </p>
                            {previous && (
                              <p className="text-xs text-muted-foreground">
                                前回: {formatCurrency(Number(previous.unit_cost))}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-xs text-muted-foreground">価格未登録</p>
                        )}
                      </div>

                      {/* Change rate */}
                      <div className="w-16 text-right">
                        {changeRate !== null ? (
                          <span className={cn(
                            'text-xs font-semibold flex items-center justify-end gap-0.5',
                            changeRate > 0 ? 'text-red-400' : changeRate < 0 ? 'text-green-400' : 'text-muted-foreground'
                          )}>
                            {changeRate > 0 ? <TrendingUp className="w-3 h-3" /> : changeRate < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                            {changeRate !== 0 ? formatChangeRate(changeRate) : '±0%'}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </div>

                      {/* History toggle */}
                      <button
                        onClick={() => toggleExpand(product.id)}
                        className="text-muted-foreground hover:text-foreground transition-colors ml-1"
                        disabled={history.length === 0}
                      >
                        {expanded
                          ? <ChevronUp className="w-4 h-4" />
                          : <ChevronDown className={cn('w-4 h-4', history.length === 0 && 'opacity-30')} />}
                      </button>
                    </div>

                    {/* Price history */}
                    {expanded && history.length > 0 && (
                      <div className="border-t border-border/50 bg-secondary/10">
                        {history.map((entry, i) => (
                          <div key={entry.id} className={cn(
                            'flex items-center gap-4 px-8 py-2.5 text-xs',
                            i === 0 && 'text-foreground',
                            i > 0 && 'text-muted-foreground',
                          )}>
                            <span className="w-28">{formatDate(entry.effective_date)}</span>
                            <span className="font-medium">
                              {formatCurrency(Number(entry.unit_cost))}/{entry.unit}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">{entry.source_type}</span>
                            {i === 0 && <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-medium">最新</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {filtered.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-sm">「{search}」に一致する商品が見つかりません</p>
        </div>
      )}

      {/* Add Price Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>価格を登録</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Product */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">商品 *</Label>
              <Select value={form.productId} onValueChange={handleProductChange}>
                <SelectTrigger className="bg-secondary/50">
                  <SelectValue placeholder="商品を選択..." />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.internal_name} <span className="text-muted-foreground ml-1">({p.category})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Price + Unit */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">単価 (PHP) *</Label>
                <Input
                  type="number"
                  placeholder="例: 580"
                  value={form.unitCost}
                  onChange={(e) => setForm((f) => ({ ...f, unitCost: e.target.value }))}
                  min="0"
                  step="0.01"
                  className="bg-secondary/50"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">単位 *</Label>
                <Input
                  placeholder="例: kg"
                  value={form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                  className="bg-secondary/50"
                />
              </div>
            </div>

            {/* Effective date */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">適用日 *</Label>
              <Input
                type="date"
                value={form.effectiveDate}
                onChange={(e) => setForm((f) => ({ ...f, effectiveDate: e.target.value }))}
                className="bg-secondary/50"
              />
            </div>

            {/* Supplier (optional) */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">仕入先 (任意)</Label>
              <Select
                value={form.supplierId}
                onValueChange={(v) => setForm((f) => ({ ...f, supplierId: v === '__none' ? '' : v }))}
              >
                <SelectTrigger className="bg-secondary/50">
                  <SelectValue placeholder="仕入先を選択..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">指定なし</SelectItem>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              キャンセル
            </Button>
            <Button onClick={handleSave} disabled={saving} className="gap-1.5">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              登録する
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
