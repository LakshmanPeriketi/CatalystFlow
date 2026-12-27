/// <reference types="vite/client" />

declare module 'lucide-react' {
  import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from 'react';
  export type LucideIcon = ForwardRefExoticComponent<
    Omit<SVGProps<SVGSVGElement>, 'ref'> & { size?: string | number } & RefAttributes<SVGSVGElement>
  >;
  const Icon: LucideIcon;
  export const Activity: LucideIcon;
  export const AlertTriangle: LucideIcon;
  export const ArrowRight: LucideIcon;
  export const BarChart3: LucideIcon;
  export const BookOpen: LucideIcon;
  export const CheckCircle2: LucideIcon;
  export const Clock: LucideIcon;
  export const Compass: LucideIcon;
  export const Cpu: LucideIcon;
  export const Download: LucideIcon;
  export const Edit3: LucideIcon;
  export const ExternalLink: LucideIcon;
  export const GitBranch: LucideIcon;
  export const KeyRound: LucideIcon;
  export const Layers: LucideIcon;
  export const Loader2: LucideIcon;
  export const Plus: LucideIcon;
  export const PlusCircle: LucideIcon;
  export const Save: LucideIcon;
  export const Search: LucideIcon;
  export const Settings: LucideIcon;
  export const ShieldAlert: LucideIcon;
  export const ShieldCheck: LucideIcon;
  export const Sparkles: LucideIcon;
  export const TrendingUp: LucideIcon;
  export const Users: LucideIcon;
  export const Wand2: LucideIcon;
  export const X: LucideIcon;
  export const Zap: LucideIcon;
}
