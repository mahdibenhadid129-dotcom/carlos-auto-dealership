import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";

export async function GET() {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await owner.supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load leads." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { leads: data || [] },
    { headers: { "Cache-Control": "no-store" } }
  );
}
