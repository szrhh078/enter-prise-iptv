import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "bg-[var(--color-signal-dim)] text-[var(--color-signal)]",
      muted: "bg-[var(--color-surface-2)] text-[var(--color-muted)]",
      live: "bg-[#3a2a05] text-[var(--color-live)]",
      danger: "bg-[#3a1414] text-[var(--color-danger)]",
      outline: "border border-[var(--color-border)] text-[var(--color-text)]",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
