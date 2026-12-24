import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#05040a]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[52rem] overflow-hidden"
      >
        <div className="brand-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,black_55%,transparent)]" />
        <div className="absolute left-1/2 top-[-14rem] h-[38rem] w-[74rem] max-w-[170vw] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[130px]" />
      </div>
      <div className="relative z-10 flex min-h-screen flex-col">
        <SiteNavbar />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </div>
    </div>
  );
}
