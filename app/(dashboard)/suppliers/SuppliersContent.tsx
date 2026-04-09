'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import type { Supplier, SupplierCategory, IntegrationType } from '@/lib/types'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Building2, Plus, Pencil, Trash2, CheckCircle2, XCircle, Loader2 } from 'lucide-react'

interface Props {
  suppliers: Supplier[]
}

const categoryLabels: Record<SupplierCategory, string> = {
  vegetables: '野菜・青果',
  meat: '肉類',
  alcohol: 'アルコール',
  others: 'その他',
}

const categoryColors: Record<SupplierCategory, string> = {
  vegetables: 'bg-green-500/15 text-green-400 border-green-500/30',
  meat: 'bg-red-500/15 text-red-400 border-red-500/30',
  alcohol: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  others: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
}

const integrationLabels: Record<IntegrationType, string> = {
  csv: 'CSV',
  api: 'API',
  manual: '手動',
}

const defaultForm = {
  name: '',
  category: 'vegetables' as SupplierCategory,
  integration_type: 'csv' as IntegrationType,
  api_enabled: false,
  csv_enabled: true,
  is_active: true,
  notes: '',
}

export function SuppliersContent({ suppliers: initialSuppliers }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Supplier | null>(null)
  const [form, setForm] = useState(defaultForm)
  const [loading, setLoading] = useState(false)
  const [storeId, setStoreId] = useState('')

  const openCreate = async () => {
    setEditTarget(null)
    setForm(defaultForm)
    if (!storeId) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data } = await supabase.from('profiles').select('store_id').eq('id', user.id).single()
        setStoreId(data?.store_id ?? '')
      }
    }
    setDialogOpen(true)
  }

  const openEdit = (supplier: Supplier) => {
    setEditTarget(supplier)
    setForm({
      name: supplier.name,
      category: supplier.category,
      integration_type: supplier.integration_type,
      api_enabled: supplier.api_enabled,
      csv_enabled: supplier.csv_enabled,
      is_active: supplier.is_active,
      notes: supplier.notes ?? '',
    })
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    if (editTarget) {
      const { data } = await supabase
        .from('suppliers')
        .update(form)
        .eq('id', editTarget.id)
        .select()
        .single()
      if (data) {
        setSuppliers((prev) => prev.map((s) => s.id === editTarget.id ? data as Supplier : s))
      }
    } else {
      const { data } = await supabase
        .from('suppliers')
        .insert({ ...form, store_id: storeId })
        .select()
        .single()
      if (data) {
        setSuppliers((prev) => [...prev, data as Supplier])
      }
    }

    setLoading(false)
    setDialogOpen(false)
    router.refresh()
  }

  const handleDelete = async (supplier: Supplier) => {
    if (!confirm(`「${supplier.name}」を削除しますか？`)) return
    await supabase.from('suppliers').delete().eq('id', supplier.id)
    setSuppliers((prev) => prev.filter((s) => s.id !== supplier.id))
  }

  const toggleActive = async (supplier: Supplier) => {
    const { data } = await supabase
      .from('suppliers')
      .update({ is_active: !supplier.is_active })
      .eq('id', supplier.id)
      .select()
      .single()
    if (data) {
      setSuppliers((prev) => prev.map((s) => s.id === supplier.id ? data as Supplier : s))
    }
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <PageHeader
        title="発注先管理"
        description="発注先のCRUDと連携設定を管理します"
        action={
          <Button size="sm" className="gap-1.5" onClick={openCreate}>
            <Plus className="w-3.5 h-3.5" />
            発注先を追加
          </Button>
        }
      />

      {suppliers.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="発注先がありません"
          description="発注先を追加して発注管理を始めましょう"
          action={<Button size="sm" onClick={openCreate}>発注先を追加</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {suppliers.map((supplier) => (
            <div
              key={supplier.id}
              className={cn(
                'bg-card border border-border rounded-xl p-5 transition-opacity',
                !supplier.is_active && 'opacity-60'
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className={cn(
                    'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
                    categoryColors[supplier.category].split(' ').slice(0, 2).join(' ')
                  )}>
                    <Building2 className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-foreground">{supplier.name}</h3>
                      <Badge
                        variant="outline"
                        className={cn('text-[11px] border', categoryColors[supplier.category])}
                      >
                        {categoryLabels[supplier.category]}
                      </Badge>
                      {!supplier.is_active && (
                        <Badge variant="outline" className="text-[11px] text-muted-foreground border-border">
                          無効
                        </Badge>
                      )}
                    </div>

                    {supplier.notes && (
                      <p className="text-xs text-muted-foreground mt-1">{supplier.notes}</p>
                    )}

                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-[11px] text-muted-foreground">
                        連携: <span className="text-foreground font-medium">{integrationLabels[supplier.integration_type]}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {supplier.csv_enabled && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30">CSV</span>
                        )}
                        {supplier.api_enabled && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400 border border-purple-500/30">API</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8 text-muted-foreground hover:text-foreground"
                    onClick={() => toggleActive(supplier)}
                    title={supplier.is_active ? '無効にする' : '有効にする'}
                  >
                    {supplier.is_active
                      ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                      : <XCircle className="w-3.5 h-3.5" />
                    }
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8 text-muted-foreground hover:text-foreground"
                    onClick={() => openEdit(supplier)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(supplier)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle>{editTarget ? '発注先を編集' : '発注先を追加'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">名前 *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                className="bg-secondary/50"
                placeholder="例: 山田青果"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">カテゴリ *</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v as SupplierCategory })}
                >
                  <SelectTrigger className="bg-secondary/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(categoryLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">連携タイプ</Label>
                <Select
                  value={form.integration_type}
                  onValueChange={(v) => setForm({ ...form, integration_type: v as IntegrationType })}
                >
                  <SelectTrigger className="bg-secondary/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="csv">CSV</SelectItem>
                    <SelectItem value="api">API</SelectItem>
                    <SelectItem value="manual">手動</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.csv_enabled}
                  onChange={(e) => setForm({ ...form, csv_enabled: e.target.checked })}
                  className="w-4 h-4 rounded accent-primary"
                />
                <span className="text-xs text-foreground">CSV取込</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.api_enabled}
                  onChange={(e) => setForm({ ...form, api_enabled: e.target.checked })}
                  className="w-4 h-4 rounded accent-primary"
                />
                <span className="text-xs text-foreground">API連携</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="w-4 h-4 rounded accent-primary"
                />
                <span className="text-xs text-foreground">有効</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">メモ</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="任意のメモ"
                className="bg-secondary/50 resize-none text-sm"
                rows={2}
              />
            </div>

            <div className="flex gap-2 justify-end pt-1">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                キャンセル
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : editTarget ? '更新' : '追加'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
