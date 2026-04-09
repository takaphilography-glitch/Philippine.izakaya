'use client'

import { usePathname } from 'next/navigation'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'

const pageTitles: Record<string, string> = {
  '/dashboard': 'ダッシュボード',
  '/orders': '統合発注一覧',
  '/delivery': '納品確認',
  '/suppliers': '発注先管理',
  '/products': '商品マッピング',
  '/history': '履歴',
}

export function Header() {
  const pathname = usePathname()
  const segment = '/' + pathname.split('/')[1]
  const title = pageTitles[segment] ?? 'OrderSync'
  const today = new Date().toLocaleDateString('ja-JP', {
    year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'
  })

  return (
    <header className="sticky top-0 z-40 h-14 bg-background/80 backdrop-blur-sm border-b border-border flex items-center px-6 gap-4">
      <div className="flex-1">
        <span className="text-sm text-muted-foreground">{today}</span>
      </div>
      <Button variant="ghost" size="icon" className="relative w-8 h-8">
        <Bell className="w-4 h-4" />
      </Button>
    </header>
  )
}

export { pageTitles }
