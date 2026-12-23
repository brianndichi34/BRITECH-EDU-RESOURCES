import { cn } from "@/lib/utils";

export function BrandLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return <span className={cn("britech-brand", compact && "britech-brand-compact", className)}><img src="/brand/britech-192.png" srcSet="/brand/britech-192.png 192w, /brand/britech-icon.png 512w" sizes="46px" alt="BRITECH EDU RESOURCES logo" /><span><strong>BRITECH</strong><small>EDU RESOURCES</small></span></span>;
}
