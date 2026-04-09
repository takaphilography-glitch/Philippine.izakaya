'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  ShoppingCart,
  ClipboardCheck,
  Building2,
  GitMerge,
  History,
  LogOut,
  ChefHat,
  TrendingUp,
  UtensilsCrossed,
  DollarSign,
  Boxes,
  Camera,
  Lightbulb,
  FlaskConical,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const mainNavigation = [
  { name: 'ダッシュボード', href: '/dashboard', icon: LayoutDashboard },
  { name: '統合発注一覧', href: '/orders', icon: ShoppingCart },
  { name: '納品確認', href: '/delivery', icon: ClipboardCheck },
  { name: '発注先管理', href: '/suppliers', icon: Building2 },
  { name: '商品マッピング', href: '/products', icon: GitMerge },
  { name: '履歴', href: '/history', icon: History },
]

const costNavigation = [
  { name: '原価ダッシュボード', href: '/cost', icon: TrendingUp, exact: true },
  { name: '価格管理', href: '/cost/prices', icon: DollarSign },
  { name: 'メニュー管理', href: '/cost/menus', icon: UtensilsCrossed },
  { name: '居酒屋サンプル原価', href: '/cost/sample-izakaya', icon: FlaskConical },
]

const inventoryNavigation = [
  { name: '在庫一覧', href: '/inventory', icon: Boxes, exact: true },
  { name: 'スナップショット', href: '/inventory/snapshots', icon: Camera },
  { name: '発注提案', href: '/order-suggestions', icon: Lightbulb },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href)

  return (
    <aside className="fixed inset-y-0 left-0 z-50 w-[240px] flex flex-col bg-sidebar border-r border-sidebar-border">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 h-14 border-b border-sidebar-border flex-shrink-0">
        <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
          <ChefHat className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="text-sm font-semibold text-foreground tracking-tight">OrderSync</span>
        <span className="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded bg-primary/20 text-primary">
          Beta
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {/* 発注・納品 */}
        <div className="px-2 py-1.5 mb-1">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">発注・納品</p>
        </div>
        {mainNavigation.map((item) => {
          const active = isActive(item.href)
          return (
            <Link key={item.href} href={item.href}
              className={cn('sidebar-item', active && 'active text-foreground bg-secondary')}>
              <item.icon className={cn('w-4 h-4 flex-shrink-0', active ? 'text-primary' : '')} />
              <span>{item.name}</span>
              {active && <span className="ml-auto w-1 h-1 rounded-full bg-primary" />}
            </Link>
          )
        })}

        {/* 原価管理 */}
        <div className="px-2 py-1.5 mt-4 mb-1">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">原価管理</p>
        </div>
        {costNavigation.map((item) => {
          const active = isActive(item.href, item.exact)
          return (
            <Link key={item.href} href={item.href}
              className={cn('sidebar-item', active && 'active text-foreground bg-secondary')}>
              <item.icon className={cn('w-4 h-4 flex-shrink-0', active ? 'text-primary' : '')} />
              <span>{item.name}</span>
              {active && <span className="ml-auto w-1 h-1 rounded-full bg-primary" />}
            </Link>
          )
        })}

        {/* 在庫管理 */}
        <div className="px-2 py-1.5 mt-4 mb-1">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">在庫管理</p>
        </div>
        {inventoryNavigation.map((item) => {
          const active = isActive(item.href, item.exact)
          return (
            <Link key={item.href} href={item.href}
              className={cn('sidebar-item', active && 'active text-foreground bg-secondary')}>
              <item.icon className={cn('w-4 h-4 flex-shrink-0', active ? 'text-primary' : '')} />
              <span>{item.name}</span>
              {active && <span className="ml-auto w-1 h-1 rounded-full bg-primary" />}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-sidebar-border">
        <button onClick={handleSignOut}
          className="sidebar-item w-full text-destructive hover:text-destructive hover:bg-destructive/10">
          <LogOut className="w-4 h-4 flex-shrink-0" />
          <span>ログアウト</span>
        </button>
      </div>
    </aside>
  )
}
