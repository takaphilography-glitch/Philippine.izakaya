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
import {
  getCostRateLevel,
  menuCategoryLabel,
  MENU_CATEGORIES,
  calcCostRate,
} from '@/lib/utils/cost'
import { formatCurrency, formatPercent } from '@/lib/utils/format'
import type { MenuCostResult, Product } from '@/lib/types'
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
  X,
} from 'lucide-react'

interface Props {
  menuCosts: MenuCostResult[]
  products: Product[]
  latestPrices: Record<string, number> // product_id → unit_cost
}

interface IngredientDraft {
  product_id: string
  quantity: string
  unit: string
}

interface MenuFormState {
  name: string
  category: string
  sale_price: string
  is_active: boolean
  ingredients: IngredientDraft[]
}

const EMPTY_FORM: MenuFormState = {
  name: '',
  category: 'set',
  sale_price: '',
  is_active: true,
  ingredients: [],
}

function CostRateBadge({ rate }: { rate: number }) {
  const level = getCostRateLevel(rate)
  return (
    <span className={cn(
      'inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md whitespace-nowrap',
      level === 'good' && 'bg-green-500/15 text-green-400',
      level === 'warning' && 'bg-yellow-500/15 text-yellow-400',
      level === 'danger' && 'bg-red-500/15 text-red-400',
    )}>
      {level !== 'good' && <AlertTriangle className="w-3 h-3" />}
      {level === 'good' && <CheckCircle2 className="w-3 h-3" />}
      {formatPercent(rate)}
    </span>
  )
}

export function MenusContent({ menuCosts, products, latestPrices }: Props) {
  const router = useRouter()
  const supabase = createClient()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState<MenuFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  // Live cost calculation for dialog preview
  const liveCost = form.ingredients.reduce((sum, ing) => {
    const qty = parseFloat(ing.quantity)
    const price = latestPrices[ing.product_id] ?? 0
    return sum + (isNaN(qty) ? 0 : qty * price)
  }, 0)
  const liveSalePrice = parseFloat(form.sale_price) || 0
  const liveCostRate = calcCostRate(liveCost, liveSalePrice)
  const liveLevel = getCostRateLevel(liveCostRate)

  const filteredMenus = menuCosts.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    menuCategoryLabel(m.category).includes(search)
  )

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }

  const openCreate = () => {
    setEditId(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setDialogOpen(true)
  }

  const openEdit = (menu: MenuCostResult) => {
    setEditId(menu.menu_item_id)
    setForm({
      name: menu.name,
      category: menu.category,
      sale_price: String(menu.sale_price),
      is_active: menu.is_active,
      ingredients: menu.ingredients.map((ing) => ({
        product_id: ing.product_id,
        quantity: String(ing.quantity),
        unit: ing.unit,
      })),
    })
    setFormError(null)
    setDialogOpen(true)
  }

  const addIngredient = () => {
    setForm((f) => ({
      ...f,
      ingredients: [...f.ingredients, { product_id: '', quantity: '', unit: '' }],
    }))
  }

  const removeIngredient = (index: number) => {
    setForm((f) => ({
      ...f,
      ingredients: f.ingredients.filter((_, i) => i !== index),
    }))
  }

  const updateIngredient = (
    index: number,
    field: keyof IngredientDraft,
    value: string
  ) => {
    setForm((f) => {
      const next = [...f.ingredients]
      if (field === 'product_id') {
        const product = products.find((p) => p.id === value)
        next[index] = { ...next[index], product_id: value, unit: product?.default_unit ?? next[index].unit }
      } else {
        next[index] = { ...next[index], [field]: value }
      }
      return { ...f, ingredients: next }
    })
  }

  const validate = (): string | null => {
    if (!form.name.trim()) return 'メニュー名を入力してください'
    if (!form.sale_price || isNaN(parseFloat(form.sale_price))) return '売価を正しく入力してください'
    for (let i = 0; i < form.ingredients.length; i++) {
      const ing = form.ingredients[i]
      if (!ing.product_id) return `食材 ${i + 1}: 商品を選択してください`
      if (!ing.quantity || isNaN(parseFloat(ing.quantity))) return `食材 ${i + 1}: 数量を正しく入力してください`
      if (!ing.unit) return `食材 ${i + 1}: 単位を入力してください`
    }
    return null
  }

  const handleSave = async () => {
    const err = validate()
    if (err) { setFormError(err); return }

    setSaving(true)
    setFormError(null)

    const { data: profile } = await supabase.from('profiles').select('store_id').single()
    if (!profile) { setFormError('プロフィール取得エラー'); setSaving(false); return }

    const menuPayload = {
      store_id: profile.store_id,
      name: form.name.trim(),
      category: form.category,
      sale_price: parseFloat(form.sale_price),
      is_active: form.is_active,
    }

    let menuItemId = editId

    if (editId) {
      // Update menu
      const { error } = await supabase.from('menu_items').update(menuPayload).eq('id', editId)
      if (error) { setFormError(`更新失敗: ${error.message}`); setSaving(false); return }
      // Delete old ingredients
      await supabase.from('menu_item_ingredients').delete().eq('menu_item_id', editId)
    } else {
      // Insert menu
      const { data, error } = await supabase.from('menu_items').insert(menuPayload).select().single()
      if (error || !data) { setFormError(`作成失敗: ${error?.message}`); setSaving(false); return }
      menuItemId = data.id
    }

    // Insert ingredients
    if (form.ingredients.length > 0 && menuItemId) {
      const ingPayload = form.ingredients.map((ing) => ({
        menu_item_id: menuItemId!,
        product_id: ing.product_id,
        quantity: parseFloat(ing.quantity),
        unit: ing.unit,
      }))
      const { error } = await supabase.from('menu_item_ingredients').insert(ingPayload)
      if (error) { setFormError(`食材保存失敗: ${error.message}`); setSaving(false); return }
    }

    setSaving(false)
    setDialogOpen(false)
    router.refresh()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('このメニューを削除しますか？')) return
    setDeletingId(id)
    await supabase.from('menu_items').delete().eq('id', id)
    setDeletingId(null)
    router.refresh()
  }

  const handleToggleActive = async (menu: MenuCostResult) => {
    await supabase
      .from('menu_items')
      .update({ is_active: !menu.is_active })
      .eq('id', menu.menu_item_id)
    router.refresh()
  }

  // Group by category for display
  const categories = Array.from(new Set(menuCosts.map((m) => m.category)))

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="メニュー管理"
        description="メニューごとの原価率を管理します"
        action={
          <Button onClick={openCreate} size="sm" className="gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            メニューを追加
          </Button>
        }
      />

      {/* Search */}
      <div className="flex items-center gap-3">
        <Input
          placeholder="メニュー名・カテゴリで検索..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs bg-secondary/50 text-sm"
        />
        <p className="text-xs text-muted-foreground">{filteredMenus.length}件</p>
      </div>

      {/* Empty state */}
      {menuCosts.length === 0 && (
        <div className="bg-card border border-border rounded-xl py-16 text-center">
          <UtensilsCrossed className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">メニューがありません</p>
          <p className="text-xs text-muted-foreground mb-4">メニューを追加して原価率を管理しましょう</p>
          <Button onClick={openCreate} size="sm" className="gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            最初のメニューを追加
          </Button>
        </div>
      )}

      {/* Menu list by category */}
      {categories.map((cat) => {
        const catMenus = filteredMenus.filter((m) => m.category === cat)
        if (catMenus.length === 0) return null
        return (
          <div key={cat} className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-border bg-secondary/20">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {menuCategoryLabel(cat)}
              </h3>
            </div>

            <div className="divide-y divide-border/50">
              {catMenus.map((menu) => {
                const level = getCostRateLevel(menu.cost_rate)
                const expanded = expandedIds.has(menu.menu_item_id)
                const isDeleting = deletingId === menu.menu_item_id

                return (
                  <div key={menu.menu_item_id}>
                    {/* Summary row */}
                    <div className={cn(
                      'flex items-center gap-3 px-5 py-4',
                      !menu.is_active && 'opacity-50'
                    )}>
                      {/* Name + cost bar */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <p className="text-sm font-medium text-foreground truncate">{menu.name}</p>
                          {!menu.is_active && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">非表示</span>
                          )}
                        </div>
                        {/* Cost bar */}
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                level === 'good' && 'bg-green-500',
                                level === 'warning' && 'bg-yellow-500',
                                level === 'danger' && 'bg-red-500',
                              )}
                              style={{ width: `${Math.min(100, menu.cost_rate * 2)}%` }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground whitespace-nowrap">
                            原価 {formatCurrency(menu.total_cost)}
                          </p>
                        </div>
                      </div>

                      {/* Price info */}
                      <div className="text-right min-w-[90px]">
                        <p className="text-sm font-semibold text-foreground">{formatCurrency(menu.sale_price)}</p>
                        <p className="text-xs text-muted-foreground">利益 {formatCurrency(menu.profit)}</p>
                      </div>

                      {/* Cost rate badge */}
                      <CostRateBadge rate={menu.cost_rate} />

                      {/* Actions */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => toggleExpand(menu.menu_item_id)}
                          className="w-7 h-7 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                        >
                          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => openEdit(menu)}
                          className="w-7 h-7 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(menu.menu_item_id)}
                          disabled={isDeleting}
                          className="w-7 h-7 rounded flex items-center justify-center text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Ingredient breakdown */}
                    {expanded && (
                      <div className="border-t border-border/50 bg-secondary/10 px-8 py-3 space-y-1.5">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-medium text-muted-foreground">食材内訳</p>
                          <button
                            onClick={() => handleToggleActive(menu)}
                            className="text-[11px] text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
                          >
                            {menu.is_active ? '非表示にする' : '表示する'}
                          </button>
                        </div>

                        {menu.ingredients.length === 0 ? (
                          <p className="text-xs text-muted-foreground">食材が登録されていません</p>
                        ) : (
                          menu.ingredients.map((ing) => (
                            <div key={ing.product_id} className="flex items-center gap-3 text-xs">
                              <span className="text-muted-foreground w-4">•</span>
                              <span className="flex-1 text-foreground">{ing.product_name}</span>
                              <span className="text-muted-foreground">{ing.quantity}{ing.unit}</span>
                              <span className="text-muted-foreground w-20 text-right">
                                {formatCurrency(ing.unit_cost)}/{ing.unit}
                              </span>
                              <span className={cn(
                                'w-16 text-right font-medium',
                                ing.has_price ? 'text-foreground' : 'text-muted-foreground'
                              )}>
                                {ing.has_price ? formatCurrency(ing.subtotal) : '価格未登録'}
                              </span>
                            </div>
                          ))
                        )}

                        <div className="flex justify-end pt-1 border-t border-border/50 mt-2">
                          <span className="text-xs font-semibold text-foreground">
                            合計原価: {formatCurrency(menu.total_cost)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {/* Menu Form Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? 'メニューを編集' : 'メニューを追加'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Basic info */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">メニュー名 *</Label>
                <Input
                  placeholder="例: 牛丼"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="bg-secondary/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">カテゴリ *</Label>
                  <Select
                    value={form.category}
                    onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
                  >
                    <SelectTrigger className="bg-secondary/50">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MENU_CATEGORIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">売価 (PHP) *</Label>
                  <Input
                    type="number"
                    placeholder="例: 450"
                    value={form.sale_price}
                    onChange={(e) => setForm((f) => ({ ...f, sale_price: e.target.value }))}
                    min="0"
                    step="0.01"
                    className="bg-secondary/50"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-sm text-foreground">メニューを表示する（アクティブ）</span>
              </label>
            </div>

            {/* Live cost preview */}
            {liveSalePrice > 0 && (
              <div className={cn(
                'rounded-lg px-4 py-3 border text-sm',
                liveLevel === 'good' && 'bg-green-500/10 border-green-500/20',
                liveLevel === 'warning' && 'bg-yellow-500/10 border-yellow-500/20',
                liveLevel === 'danger' && 'bg-red-500/10 border-red-500/20',
              )}>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">原価プレビュー</span>
                  <span className={cn(
                    'font-bold',
                    liveLevel === 'good' && 'text-green-400',
                    liveLevel === 'warning' && 'text-yellow-400',
                    liveLevel === 'danger' && 'text-red-400',
                  )}>
                    {formatPercent(liveCostRate)}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-muted-foreground">
                    原価 {formatCurrency(liveCost)} / 利益 {formatCurrency(liveSalePrice - liveCost)}
                  </span>
                </div>
              </div>
            )}

            {/* Ingredients */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium">食材</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addIngredient}
                  className="gap-1 h-7 text-xs"
                >
                  <Plus className="w-3 h-3" />
                  追加
                </Button>
              </div>

              {form.ingredients.length === 0 && (
                <p className="text-xs text-muted-foreground py-2">食材を追加してください</p>
              )}

              {form.ingredients.map((ing, i) => {
                const priceForProduct = latestPrices[ing.product_id]
                const qty = parseFloat(ing.quantity)
                const subtotal = priceForProduct && !isNaN(qty) ? priceForProduct * qty : null

                return (
                  <div key={i} className="flex items-end gap-2 p-3 rounded-lg bg-secondary/30 border border-border/50">
                    <div className="flex-1 space-y-1">
                      <Label className="text-[10px] text-muted-foreground">商品</Label>
                      <Select
                        value={ing.product_id}
                        onValueChange={(v) => updateIngredient(i, 'product_id', v)}
                      >
                        <SelectTrigger className="h-8 text-xs bg-secondary/50">
                          <SelectValue placeholder="選択..." />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.internal_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-20 space-y-1">
                      <Label className="text-[10px] text-muted-foreground">数量</Label>
                      <Input
                        type="number"
                        placeholder="0"
                        value={ing.quantity}
                        onChange={(e) => updateIngredient(i, 'quantity', e.target.value)}
                        min="0"
                        step="0.001"
                        className="h-8 text-xs bg-secondary/50"
                      />
                    </div>
                    <div className="w-16 space-y-1">
                      <Label className="text-[10px] text-muted-foreground">単位</Label>
                      <Input
                        placeholder="kg"
                        value={ing.unit}
                        onChange={(e) => updateIngredient(i, 'unit', e.target.value)}
                        className="h-8 text-xs bg-secondary/50"
                      />
                    </div>
                    {subtotal !== null && (
                      <div className="w-16 space-y-1">
                        <Label className="text-[10px] text-muted-foreground">小計</Label>
                        <div className="h-8 flex items-center text-xs text-foreground font-medium">
                          {formatCurrency(subtotal)}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removeIngredient(i)}
                      className="mb-0.5 w-7 h-8 flex items-center justify-center text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )
              })}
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
              {editId ? '更新する' : '作成する'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
