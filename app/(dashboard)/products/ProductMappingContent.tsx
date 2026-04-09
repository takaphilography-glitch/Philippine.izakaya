'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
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
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GitMerge, Plus, Pencil, Trash2, Package, Loader2 } from 'lucide-react'

interface Props {
  products: any[]
  suppliers: any[]
  mappings: any[]
}

export function ProductMappingContent({ products: initialProducts, suppliers, mappings: initialMappings }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [products, setProducts] = useState(initialProducts)
  const [mappings, setMappings] = useState(initialMappings)
  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [mappingDialogOpen, setMappingDialogOpen] = useState(false)
  const [editProduct, setEditProduct] = useState<any>(null)
  const [editMapping, setEditMapping] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [storeId, setStoreId] = useState('')

  const [productForm, setProductForm] = useState({ internal_name: '', category: '', default_unit: 'kg' })
  const [mappingForm, setMappingForm] = useState({
    supplier_id: '',
    product_id: '',
    supplier_product_name: '',
    supplier_sku: '',
    unit: 'kg',
  })

  const getStoreId = async () => {
    if (storeId) return storeId
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return ''
    const { data } = await supabase.from('profiles').select('store_id').eq('id', user.id).single()
    const sid = data?.store_id ?? ''
    setStoreId(sid)
    return sid
  }

  // Product CRUD
  const openCreateProduct = async () => {
    await getStoreId()
    setEditProduct(null)
    setProductForm({ internal_name: '', category: '', default_unit: 'kg' })
    setProductDialogOpen(true)
  }

  const openEditProduct = (p: any) => {
    setEditProduct(p)
    setProductForm({ internal_name: p.internal_name, category: p.category, default_unit: p.default_unit })
    setProductDialogOpen(true)
  }

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const sid = await getStoreId()

    if (editProduct) {
      const { data } = await supabase.from('products').update(productForm).eq('id', editProduct.id).select().single()
      if (data) setProducts((prev) => prev.map((p) => p.id === editProduct.id ? data : p))
    } else {
      const { data } = await supabase.from('products').insert({ ...productForm, store_id: sid }).select().single()
      if (data) setProducts((prev) => [...prev, data])
    }

    setLoading(false)
    setProductDialogOpen(false)
    router.refresh()
  }

  const deleteProduct = async (p: any) => {
    if (!confirm(`「${p.internal_name}」を削除しますか？`)) return
    await supabase.from('products').delete().eq('id', p.id)
    setProducts((prev) => prev.filter((x) => x.id !== p.id))
  }

  // Mapping CRUD
  const openCreateMapping = async () => {
    await getStoreId()
    setEditMapping(null)
    setMappingForm({ supplier_id: '', product_id: '', supplier_product_name: '', supplier_sku: '', unit: 'kg' })
    setMappingDialogOpen(true)
  }

  const openEditMapping = (m: any) => {
    setEditMapping(m)
    setMappingForm({
      supplier_id: m.supplier_id,
      product_id: m.product_id,
      supplier_product_name: m.supplier_product_name,
      supplier_sku: m.supplier_sku ?? '',
      unit: m.unit,
    })
    setMappingDialogOpen(true)
  }

  const handleMappingSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const sid = await getStoreId()

    if (editMapping) {
      const { data } = await supabase
        .from('supplier_products')
        .update(mappingForm)
        .eq('id', editMapping.id)
        .select(`*, supplier:suppliers(id,name), product:products(id,internal_name,category,default_unit)`)
        .single()
      if (data) setMappings((prev) => prev.map((m) => m.id === editMapping.id ? data : m))
    } else {
      const { data } = await supabase
        .from('supplier_products')
        .insert({ ...mappingForm, store_id: sid })
        .select(`*, supplier:suppliers(id,name), product:products(id,internal_name,category,default_unit)`)
        .single()
      if (data) setMappings((prev) => [data, ...prev])
    }

    setLoading(false)
    setMappingDialogOpen(false)
    router.refresh()
  }

  const deleteMapping = async (m: any) => {
    if (!confirm('このマッピングを削除しますか？')) return
    await supabase.from('supplier_products').delete().eq('id', m.id)
    setMappings((prev) => prev.filter((x) => x.id !== m.id))
  }

  return (
    <div className="space-y-4 max-w-5xl">
      <PageHeader
        title="商品マッピング"
        description="発注先ごとの商品名を内部商品名にマッピングします"
      />

      <Tabs defaultValue="mappings">
        <TabsList className="bg-secondary/50">
          <TabsTrigger value="mappings" className="text-sm">マッピング一覧</TabsTrigger>
          <TabsTrigger value="products" className="text-sm">内部商品マスタ</TabsTrigger>
        </TabsList>

        {/* Mappings Tab */}
        <TabsContent value="mappings" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button size="sm" className="gap-1.5" onClick={openCreateMapping}>
              <Plus className="w-3.5 h-3.5" />
              マッピングを追加
            </Button>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            {mappings.length === 0 ? (
              <EmptyState
                icon={GitMerge}
                title="マッピングがありません"
                description="発注先の商品名と内部商品名を紐付けましょう"
                action={<Button size="sm" onClick={openCreateMapping}>マッピングを追加</Button>}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs text-muted-foreground font-medium pl-5">発注先</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium">発注先商品名</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium">内部商品名</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium">SKU</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium">単位</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mappings.map((m) => (
                    <TableRow key={m.id} className="border-b border-border/40 hover:bg-secondary/20">
                      <TableCell className="pl-5 py-3">
                        <span className="text-xs font-medium bg-secondary px-2 py-0.5 rounded-md">
                          {m.supplier?.name}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 text-sm">{m.supplier_product_name}</TableCell>
                      <TableCell className="py-3 text-sm font-medium text-foreground">
                        {m.product?.internal_name}
                      </TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">{m.supplier_sku ?? '—'}</TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">{m.unit}</TableCell>
                      <TableCell className="py-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => openEditMapping(m)}>
                            <Pencil className="w-3 h-3 text-muted-foreground" />
                          </Button>
                          <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => deleteMapping(m)}>
                            <Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        {/* Products Tab */}
        <TabsContent value="products" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button size="sm" className="gap-1.5" onClick={openCreateProduct}>
              <Plus className="w-3.5 h-3.5" />
              商品を追加
            </Button>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            {products.length === 0 ? (
              <EmptyState
                icon={Package}
                title="商品マスタがありません"
                description="内部商品マスタを登録してください"
                action={<Button size="sm" onClick={openCreateProduct}>商品を追加</Button>}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs text-muted-foreground font-medium pl-5">商品名</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium">カテゴリ</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium">デフォルト単位</TableHead>
                    <TableHead className="text-xs text-muted-foreground font-medium w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id} className="border-b border-border/40 hover:bg-secondary/20">
                      <TableCell className="pl-5 py-3 text-sm font-medium">{p.internal_name}</TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">{p.category || '—'}</TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">{p.default_unit}</TableCell>
                      <TableCell className="py-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => openEditProduct(p)}>
                            <Pencil className="w-3 h-3 text-muted-foreground" />
                          </Button>
                          <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => deleteProduct(p)}>
                            <Trash2 className="w-3 h-3 text-muted-foreground" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Product Dialog */}
      <Dialog open={productDialogOpen} onOpenChange={setProductDialogOpen}>
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle>{editProduct ? '商品を編集' : '商品を追加'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleProductSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">内部商品名 *</Label>
              <Input
                value={productForm.internal_name}
                onChange={(e) => setProductForm({ ...productForm, internal_name: e.target.value })}
                required
                className="bg-secondary/50"
                placeholder="例: トマト"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">カテゴリ</Label>
              <Input
                value={productForm.category}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                className="bg-secondary/50"
                placeholder="例: 野菜"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">デフォルト単位 *</Label>
              <Input
                value={productForm.default_unit}
                onChange={(e) => setProductForm({ ...productForm, default_unit: e.target.value })}
                required
                className="bg-secondary/50"
                placeholder="例: kg, 個, 箱"
              />
            </div>
            <div className="flex gap-2 justify-end pt-1">
              <Button type="button" variant="outline" onClick={() => setProductDialogOpen(false)}>キャンセル</Button>
              <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : editProduct ? '更新' : '追加'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mapping Dialog */}
      <Dialog open={mappingDialogOpen} onOpenChange={setMappingDialogOpen}>
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle>{editMapping ? 'マッピングを編集' : 'マッピングを追加'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleMappingSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">発注先 *</Label>
              <Select value={mappingForm.supplier_id} onValueChange={(v) => setMappingForm({ ...mappingForm, supplier_id: v ?? '' })} required>
                <SelectTrigger className="bg-secondary/50"><SelectValue placeholder="選択" /></SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">内部商品 *</Label>
              <Select value={mappingForm.product_id} onValueChange={(v) => setMappingForm({ ...mappingForm, product_id: v ?? '' })} required>
                <SelectTrigger className="bg-secondary/50"><SelectValue placeholder="選択" /></SelectTrigger>
                <SelectContent>
                  {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.internal_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">発注先での商品名 *</Label>
              <Input
                value={mappingForm.supplier_product_name}
                onChange={(e) => setMappingForm({ ...mappingForm, supplier_product_name: e.target.value })}
                required
                className="bg-secondary/50"
                placeholder="例: 完熟トマト"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">SKU</Label>
                <Input
                  value={mappingForm.supplier_sku}
                  onChange={(e) => setMappingForm({ ...mappingForm, supplier_sku: e.target.value })}
                  className="bg-secondary/50"
                  placeholder="任意"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">単位 *</Label>
                <Input
                  value={mappingForm.unit}
                  onChange={(e) => setMappingForm({ ...mappingForm, unit: e.target.value })}
                  required
                  className="bg-secondary/50"
                  placeholder="kg"
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end pt-1">
              <Button type="button" variant="outline" onClick={() => setMappingDialogOpen(false)}>キャンセル</Button>
              <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : editMapping ? '更新' : '追加'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
