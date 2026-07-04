"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tv2, Search, Heart, History, MenuIcon, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useUIStore } from "@/lib/stores/ui-store";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/utils/constants";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/categories", label: "Categories" },
  { href: "/search", label: "Search", icon: Search },
  { href: "/favorites", label: "Favorites", icon: Heart },
  { href: "/history", label: "History", icon: History },
];

export function Navbar() {
  const pathname = usePathname();
  const { sidebarOpen, toggleSidebar } = useUIStore();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-4 border-b border-[var(--color-border)] bg-[var(--color-bg)]/90 backdrop-blur px-4">
      {/* Logo */}
      <Link href="/" className="flex items-center gap-2 font-[var(--font-display)] font-bold text-[var(--color-signal)]">
        <Tv2 className="h-5 w-5" />
        <span className="hidden sm:inline">{APP_NAME}</span>
      </Link>

      {/* Desktop nav */}
      <nav className="hidden md:flex items-center gap-1 ml-4">
        {NAV_LINKS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
              pathname === href
                ? "bg-[var(--color-surface-2)] text-[var(--color-text)]"
                : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <Link href="/search">
          <Button variant="ghost" size="icon" className="md:hidden">
            <Search className="h-4 w-4" />
          </Button>
        </Link>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={toggleSidebar}>
          {sidebarOpen ? <X className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile slide-out */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed inset-y-0 right-0 z-50 w-64 bg-[var(--color-surface)] border-l border-[var(--color-border)] p-4 md:hidden"
          >
            <nav className="flex flex-col gap-1 mt-12">
              {NAV_LINKS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={toggleSidebar}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
                >
                  {Icon && <Icon className="h-4 w-4" />}
                  {label}
                </Link>
              ))}
              <div className="border-t border-[var(--color-border)] mt-4 pt-4">
                <Link href="/donate" onClick={toggleSidebar}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[var(--color-live)] hover:bg-[var(--color-surface-2)]"
                >
                  ❤️ Support Us
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
