import { NextResponse } from "next/server"
import { createClient as createAdmin } from "@supabase/supabase-js"
import { createHash, randomBytes } from "crypto"

function getAdmin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex")
}

export async function POST(req: Request) {
  const body = await req.json()
  const email = (body?.email ?? "").toLowerCase().trim()
  const code = (body?.code ?? "").trim()

  if (!email || !code) {
    return NextResponse.json({ error: "Email and code are required" }, { status: 400 })
  }

  const admin = getAdmin()

  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .single()

  if (!profile) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 400 })
  }

  const codeHash = hashCode(code)
  const now = new Date().toISOString()

  const { data: resetCode } = await admin
    .from("password_reset_codes")
    .select("id")
    .eq("user_id", profile.id)
    .eq("code_hash", codeHash)
    .is("used_at", null)
    .is("verified_at", null)
    .gt("expires_at", now)
    .order("created_at", { ascending: false })
    .limit(1)
    .single()

  if (!resetCode) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 400 })
  }

  const resetToken = randomBytes(32).toString("hex")

  await admin
    .from("password_reset_codes")
    .update({ verified_at: now, reset_token: resetToken })
    .eq("id", resetCode.id)

  return NextResponse.json({ resetToken })
}
