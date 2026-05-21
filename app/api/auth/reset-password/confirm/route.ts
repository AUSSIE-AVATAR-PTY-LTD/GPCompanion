import { NextResponse } from "next/server"
import { createClient as createAdmin } from "@supabase/supabase-js"
import { z } from "zod"

function getAdmin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

const schema = z.object({
  resetToken: z.string().min(1),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

export async function POST(req: Request) {
  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 422 })
  }

  const { resetToken, password } = parsed.data
  const admin = getAdmin()
  const now = new Date().toISOString()

  const { data: resetCode } = await admin
    .from("password_reset_codes")
    .select("id, user_id")
    .eq("reset_token", resetToken)
    .is("used_at", null)
    .not("verified_at", "is", null)
    .gt("expires_at", now)
    .single()

  if (!resetCode) {
    return NextResponse.json({ error: "Invalid or expired reset session. Please request a new code." }, { status: 400 })
  }

  const { error } = await admin.auth.admin.updateUserById(resetCode.user_id, { password })
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  await admin
    .from("password_reset_codes")
    .update({ used_at: now })
    .eq("id", resetCode.id)

  return NextResponse.json({ ok: true })
}
