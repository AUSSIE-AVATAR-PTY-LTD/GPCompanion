import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createClient as createAdmin } from "@supabase/supabase-js"
import Stripe from "stripe"
import { z } from "zod"
import { addDays } from "date-fns"

function getAdmin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("extend_trial"),
    userId: z.string().uuid(),
    days: z.number().int().min(1).max(3650),
  }),
  z.object({
    action: z.literal("set_unlimited"),
    userId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("activate"),
    userId: z.string().uuid(),
    days: z.number().int().min(1).max(3650),
  }),
  z.object({
    action: z.literal("set_trialing"),
    userId: z.string().uuid(),
    days: z.number().int().min(1).max(3650),
  }),
  z.object({
    action: z.literal("cancel"),
    userId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("set_plan"),
    userId: z.string().uuid(),
    plan: z.enum(["trial", "weekly", "monthly", "yearly"]),
  }),
])

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const adminClient = getAdmin()
  const { data: profile } = await adminClient
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single()
  if (!profile?.is_admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 422 })
  }

  const { action, userId } = parsed.data
  const now = new Date()

  switch (action) {
    case "extend_trial": {
      const { data: sub } = await adminClient
        .from("subscriptions")
        .select("trial_end, status")
        .eq("user_id", userId)
        .single()

      if (!sub) return NextResponse.json({ error: "Subscription not found" }, { status: 404 })

      const base =
        sub.status === "trialing" && sub.trial_end ? new Date(sub.trial_end) : now
      const newEnd = addDays(base, parsed.data.days)

      await adminClient
        .from("subscriptions")
        .update({ trial_end: newEnd.toISOString(), status: "trialing" })
        .eq("user_id", userId)
      break
    }

    case "set_unlimited": {
      await adminClient
        .from("subscriptions")
        .update({
          status: "active",
          plan: "yearly",
          current_period_start: now.toISOString(),
          current_period_end: "2099-12-31T00:00:00.000Z",
        })
        .eq("user_id", userId)
      break
    }

    case "activate": {
      const end = addDays(now, parsed.data.days)
      await adminClient
        .from("subscriptions")
        .update({
          status: "active",
          current_period_start: now.toISOString(),
          current_period_end: end.toISOString(),
        })
        .eq("user_id", userId)
      break
    }

    case "set_trialing": {
      const trialEnd = addDays(now, parsed.data.days)
      await adminClient
        .from("subscriptions")
        .update({
          status: "trialing",
          trial_start: now.toISOString(),
          trial_end: trialEnd.toISOString(),
          current_period_start: null,
          current_period_end: null,
        })
        .eq("user_id", userId)
      break
    }

    case "cancel": {
      const { data: sub } = await adminClient
        .from("subscriptions")
        .select("stripe_subscription_id")
        .eq("user_id", userId)
        .single()

      await adminClient
        .from("subscriptions")
        .update({ status: "canceled" })
        .eq("user_id", userId)

      if (sub?.stripe_subscription_id) {
        try {
          const stripe = new Stripe(process.env.LIVE_STRIPE_SECRET_KEY!)
          await stripe.subscriptions.cancel(sub.stripe_subscription_id)
        } catch {
          // Don't fail if Stripe cancel errors
        }
      }
      break
    }

    case "set_plan": {
      await adminClient
        .from("subscriptions")
        .update({ plan: parsed.data.plan })
        .eq("user_id", userId)
      break
    }
  }

  return NextResponse.json({ ok: true })
}
