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

import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Dumbbell },
  { href: "/insights", label: "Insights", icon: Trophy },
  { href: "/progress", label: "Progress", icon: LineChart },
  { href: "/workouts", label: "Workouts", icon: Plus },
  { href: "/recommendations", label: "AI Coach", icon: Sparkles },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur">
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

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 pb-28">
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-4 z-30 px-4">
        <div className="mx-auto flex max-w-3xl gap-1 overflow-x-auto rounded-full border border-border bg-card/95 p-1 shadow-lg backdrop-blur">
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
                  "flex min-w-fit flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
