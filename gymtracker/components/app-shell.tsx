"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Dumbbell,
  LineChart,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trophy,
} from "lucide-react";

import { CoachChatFab } from "@/components/coach-chat";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Home", shortLabel: "Home", icon: Dumbbell },
  { href: "/insights", label: "Insights", shortLabel: "Stats", icon: Trophy },
  { href: "/progress", label: "Progress", shortLabel: "Progress", icon: LineChart },
  { href: "/workouts", label: "Workouts", shortLabel: "Log", icon: Plus },
  { href: "/recommendations", label: "AI Coach", shortLabel: "Coach", icon: Sparkles },
] as const;

export function AppShell({
  children,
  openaiConfigured,
}: {
  children: ReactNode;
  openaiConfigured: boolean;
}) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            gymnote<span className="text-primary">+</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={theme === "navy" ? "Switch to light mode" : "Switch to deep navy mode"}
              onClick={toggleTheme}
            >
              {theme === "navy" ? <Sun /> : <Moon />}
            </Button>
            <Button asChild>
              <Link href="/workouts">
                <Plus />
                Log
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <div className="mx-auto flex max-w-3xl gap-1 rounded-full border border-border bg-card/95 p-1 shadow-lg backdrop-blur">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[10px] font-medium transition-colors md:min-h-10 md:flex-row md:gap-1.5 md:px-3 md:text-xs",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 md:size-3.5" />
                <span className="truncate md:hidden">{item.shortLabel}</span>
                <span className="hidden truncate md:inline">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <CoachChatFab openaiConfigured={openaiConfigured} />
    </div>
  );
}
