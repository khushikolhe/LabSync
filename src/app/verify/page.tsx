import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { VerifyClient } from "@/components/VerifyClient";

export default async function VerifyIndexPage() {
  const user = await getSessionUser();
  return (
    <div className="min-h-screen bg-[#F8FAFC] bg-hero-mesh">
      <Navbar user={user} />
      <VerifyClient />
    </div>
  );
}
