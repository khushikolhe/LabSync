import { NextResponse } from "next/server";
import { requireStudent } from "@/lib/rbac";
import { handleApiError } from "@/lib/api-error";
import { syncAndGetStudentNoDues } from "@/lib/no-dues-service";

export async function GET() {
  try {
    const student = await requireStudent();
    const data = await syncAndGetStudentNoDues(student.userId);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
