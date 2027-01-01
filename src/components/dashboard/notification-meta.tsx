import {
  Bell,
  CalendarCheck,
  CreditCard,
  Globe2,
  Inbox,
  Megaphone,
  MessageSquare,
  Receipt,
  Wallet,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  lead_created: Inbox,
  booking_created: CalendarCheck,
  rescue_replied: MessageSquare,
  subscription_started: Wallet,
  subscription_plan_changed: Receipt,
  subscription_cancelled: Receipt,
  payment_failed: CreditCard,
  domain_verified: Globe2,
  domain_failed: Globe2,
  announcement: Megaphone,
};

const TONES: Record<string, string> = {
  lead_created: "border-violet-500/30 bg-violet-500/10 text-violet-200",
  booking_created: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
  rescue_replied: "border-sky-500/30 bg-sky-500/10 text-sky-200",
  subscription_started: "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-200",
  subscription_plan_changed: "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-200",
  subscription_cancelled: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  payment_failed: "border-red-500/30 bg-red-500/10 text-red-200",
  domain_verified: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
  domain_failed: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  announcement: "border-violet-500/30 bg-violet-500/10 text-violet-200",
};

export function notificationIcon(type: string): LucideIcon {
  return ICONS[type] ?? Bell;
}

export function notificationTone(type: string): string {
  return TONES[type] ?? "border-white/10 bg-white/[0.04] text-zinc-300";
}
