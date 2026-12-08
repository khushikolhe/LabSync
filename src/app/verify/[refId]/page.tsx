import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { VerifyClient } from "@/components/VerifyClient";

export default async function VerifyRefPage({
  params,
}: {
  params: Promise<{ refId: string }>;
}) {
  const user = await getSessionUser();
  const { refId } = await params;

  return (
    <div className="min-h-screen bg-[#F8FAFC] bg-hero-mesh">
      <Navbar user={user} />
      <VerifyClient initialRefId={decodeURIComponent(refId)} />
    </div>
  );
}
