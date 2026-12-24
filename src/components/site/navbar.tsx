import { getSession } from "@/lib/session";
import { SiteNavbarClient } from "@/components/site/navbar-client";

export async function SiteNavbar() {
  const session = await getSession();
  return <SiteNavbarClient signedIn={Boolean(session?.user)} />;
}
