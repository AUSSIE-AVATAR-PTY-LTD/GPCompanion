import { NextResponse } from "next/server"
import { createClient as createAdmin } from "@supabase/supabase-js"
import { createHash } from "crypto"
import { addMinutes } from "date-fns"
import { sendEmail, passwordResetHtml } from "@/lib/email"

function getAdmin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

function randomSixDigit() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex")
}

export async function POST(req: Request) {
  const body = await req.json()
  const email = (body?.email ?? "").toLowerCase().trim()
  if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 })

  const admin = getAdmin()

  // Look up user — don't reveal if email exists either way
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .single()

  if (!profile) return NextResponse.json({ ok: true })

  // Rate limit: max 3 codes per hour
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count } = await admin
    .from("password_reset_codes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .gte("created_at", oneHourAgo)

  if ((count ?? 0) >= 3) return NextResponse.json({ ok: true })

  // Invalidate any previous unused codes for this user
  await admin
    .from("password_reset_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", profile.id)
    .is("used_at", null)

  const code = randomSixDigit()
  const codeHash = hashCode(code)
  const expiresAt = addMinutes(new Date(), 15)

  await admin.from("password_reset_codes").insert({
    user_id: profile.id,
    code_hash: codeHash,
    expires_at: expiresAt.toISOString(),
  })

  try {
    await sendEmail(email, "Your GP Companion password reset code", passwordResetHtml(code))
  } catch (err) {
    console.error("Password reset email failed:", err)
  }

  return NextResponse.json({ ok: true })
}
