import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { StudentPortal } from "@/components/StudentPortal";

export default async function StudentPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/");
  }
  if (user.role !== "STUDENT") {
    redirect("/admin");
  }

  return <StudentPortal user={user} />;
}
