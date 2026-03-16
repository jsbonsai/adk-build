"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { UserButton, OrganizationSwitcher } from "@clerk/nextjs"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  Bot, 
  Home, 
  Package, 
  Key, 
  BarChart3, 
  Settings, 
  Network,
  BookOpen
} from "lucide-react"

const navigation = [
  { name: "Overview", href: "/dashboard", icon: Home },
  { name: "My Agents", href: "/dashboard/agents", icon: Package },
  { name: "API Keys", href: "/dashboard/api-keys", icon: Key },
  { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { name: "A2A Network", href: "/dashboard/a2a", icon: Network },
  { name: "Documentation", href: "/docs/preview", icon: BookOpen },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
]

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div className="hidden lg:flex lg:flex-col lg:w-64 glass-strong">
        <div className="flex h-16 items-center gap-2 border-b border-white/10 px-6">
          <Bot className="h-6 w-6 text-primary" />
          <span className="font-bold text-xl gradient-text">ADK.Build</span>
        </div>
        <ScrollArea className="flex-1 px-3 py-4">
          <nav className="space-y-1">
            {navigation.map((item) => {
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`
                    flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors
                    ${isActive 
                      ? "glass text-white" 
                      : "text-gray-300 hover:text-white hover:bg-white/10 dark:text-gray-400 dark:hover:text-white"
                    }
                  `}
                >
                  <item.icon className="h-4 w-4" />
                  {item.name}
                </Link>
              )
            })}
          </nav>
        </ScrollArea>
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-16 items-center gap-4 border-b border-white/10 glass-subtle px-6">
          <div className="flex-1 flex items-center gap-4">
            <h1 className="text-lg font-semibold">Dashboard</h1>
            {/* Organization Switcher */}
            <OrganizationSwitcher 
              appearance={{
                elements: {
                  rootBox: "flex items-center",
                  organizationSwitcherTrigger: "glass px-3 py-1.5 rounded-lg border border-white/20 text-white hover:bg-white/10 transition-all min-w-[140px] flex items-center gap-2"
                },
                variables: {
                  colorText: "white",
                  colorTextOnPrimaryBackground: "white"
                }
              }}
              createOrganizationMode="modal"
              afterCreateOrganizationUrl="/dashboard"
            />
          </div>
          
          {/* User menu */}
          <UserButton 
            appearance={{
              elements: {
                avatarBox: "glassmorphism-avatar h-8 w-8",
                userButtonBox: "glassmorphism-user-button"
              }
            }}
            afterSignOutUrl="/"
          />
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}