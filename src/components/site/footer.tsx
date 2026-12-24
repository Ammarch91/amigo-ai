import Link from "next/link";
import { Bot } from "lucide-react";
import { getSettings } from "@/lib/settings";

export async function SiteFooter() {
  const settings = await getSettings();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-[#07060d]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600">
                <Bot className="h-5 w-5 text-white" />
              </span>
              <span className="text-lg font-semibold text-white">
                BotFlow <span className="brand-gradient-text">AI</span>
              </span>
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
              An AI automation agency building chatbots, workflow automation and
              business integrations for small teams in the USA and UK.
            </p>
            {settings.email && (
              <a
                href={`mailto:${settings.email}`}
                className="mt-4 inline-block text-sm text-violet-300 hover:text-violet-200"
              >
                {settings.email}
              </a>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
              Services
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
              <li><Link href="/services" className="hover:text-white">All services</Link></li>
              <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link href="/request-quote" className="hover:text-white">Custom quotation</Link></li>
              <li><Link href="/live-demos" className="hover:text-white">Live demos</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
              Company
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
              <li><Link href="/about" className="hover:text-white">About</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-white">Privacy policy</Link></li>
              <li><Link href="/terms-of-service" className="hover:text-white">Terms of service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {settings.legalName || settings.businessName}. All rights reserved.</p>
          <p>Payments collected securely via Payoneer.</p>
        </div>
      </div>
    </footer>
  );
}
