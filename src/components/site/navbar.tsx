import Link from "next/link";
import { Bot } from "lucide-react";
import { getSession } from "@/lib/session";

export async function SiteNavbar() {
  const session = await getSession();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#05040a]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="brand-glow flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600">
            <Bot className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-white">
            BotFlow <span className="brand-gradient-text">AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-zinc-300 md:flex">
          <Link href="/services" className="transition hover:text-white">Services</Link>
          <Link href="/solutions" className="transition hover:text-white">Solutions</Link>
          <Link href="/pricing" className="transition hover:text-white">Pricing</Link>
          <Link href="/live-demos" className="transition hover:text-white">Live Demos</Link>
          <Link href="/about" className="transition hover:text-white">About</Link>
          <Link href="/contact" className="transition hover:text-white">Contact</Link>
        </nav>

        <div className="flex items-center gap-2">
          {session?.user ? (
            <>
              <Link
                href="/dashboard"
                className="hidden rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white transition hover:bg-white/5 sm:block"
              >
                Dashboard
              </Link>
              <Link
                href="/dashboard"
                className="rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-2 text-sm font-medium text-white transition hover:opacity-90"
              >
                My account
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                className="hidden rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white transition hover:bg-white/5 sm:block"
              >
                Sign in
              </Link>
              <Link
                href="/auth/sign-up"
                className="rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-2 text-sm font-medium text-white transition hover:opacity-90"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
