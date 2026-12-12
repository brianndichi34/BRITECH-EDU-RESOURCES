import { cn } from "@/lib/utils";

export function BrandLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return <span className={cn("britech-brand", compact && "britech-brand-compact", className)}><img src="/brand/britech-logo.svg" alt="BRITECH EDU RESOURCES" /><span><strong>BRITECH</strong><small>EDU RESOURCES</small></span></span>;
}
