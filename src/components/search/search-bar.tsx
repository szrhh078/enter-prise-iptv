"use client";

import { useState, useTransition, useCallback, useRef } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { SearchableChannel } from "@/lib/search/fuzzy-search";
import { trackSearch } from "@/lib/analytics/events";
import { cn } from "@/lib/utils/cn";

interface SearchBarProps {
  onResults?: (results: SearchableChannel[], query: string) => void;
  placeholder?: string;
  className?: string;
}

export function SearchBar({ onResults, placeholder = "Search channels…", className }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [isPending, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback(
    (value: string) => {
      setQuery(value);
      if (debounceRef.current) clearTimeout(debounceRef.current);

      if (!value.trim()) {
        onResults?.([], "");
        return;
      }

      debounceRef.current = setTimeout(() => {
        startTransition(async () => {
          const { searchChannels } = await import("@/lib/search/search-index");
          const results = await searchChannels(value);
          onResults?.(results, value);
          // Fire Firebase Analytics search event
          trackSearch({ query: value, resultCount: results.length });
        });
      }, 200);
    },
    [onResults]
  );

  return (
    <div className={cn("relative", className)}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-muted)]" />
      <Input
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        className="pl-9 pr-8"
      />
      {isPending && (
        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-[var(--color-muted)]" />
      )}
      {!isPending && query && (
        <button
          onClick={() => { setQuery(""); onResults?.([], ""); }}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
