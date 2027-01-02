import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { getMaintenanceSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const maintenance = await getMaintenanceSettings();
  if (maintenance.enabled) redirect("/maintenance");

  return (
    <div className="brand-shell relative flex min-h-screen flex-col overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[56rem] overflow-hidden"
      >
        <div className="brand-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,black_52%,transparent)]" />
        <div className="absolute left-1/2 top-[-16rem] h-[40rem] w-[76rem] max-w-[170vw] -translate-x-1/2 rounded-full bg-orange-700/20 blur-[130px]" />
        <div className="absolute right-[-10rem] top-[18rem] h-[26rem] w-[26rem] rounded-full bg-orange-800/10 blur-[120px]" />
      </div>
      <div className="relative z-10 flex min-h-screen flex-col">
        <SiteNavbar />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </div>
    </div>
  );
}
