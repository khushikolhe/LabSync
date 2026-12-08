import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AdminDashboard } from "@/components/AdminDashboard";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/");
  }
  if (user.role !== "ADMIN") {
    redirect("/student");
  }

  return <AdminDashboard user={user} />;
}
