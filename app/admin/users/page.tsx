import { createClient as createAdmin } from "@supabase/supabase-js"
import Stripe from "stripe"
import UserManagementClient from "./UserManagementClient"

function getAdmin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

const asSub = (raw: unknown): any | undefined => {
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : []
  return arr[0]
}

export default async function AdminUsersPage() {
  const admin = getAdmin()
  const stripe = new Stripe(process.env.LIVE_STRIPE_SECRET_KEY!)

  const { data: rawUsers } = await admin
    .from("profiles")
    .select(`
      id, first_name, last_name, email, clinic_name, clinic_address,
      position, phone_number, is_admin, created_at,
      subscriptions (
        id, plan, status, trial_start, trial_end,
        current_period_start, current_period_end,
        stripe_subscription_id, stripe_customer_id
      )
    `)
    .order("created_at", { ascending: false })

  const users = rawUsers ?? []

  // Fetch paid invoice totals per Stripe customer
  const customerIds = users
    .map((u) => asSub(u.subscriptions)?.stripe_customer_id)
    .filter(Boolean) as string[]

  const revenueByCustomer: Record<string, number> = {}
  await Promise.all(
    customerIds.map(async (cid) => {
      try {
        const invoices = await stripe.invoices.list({ customer: cid, limit: 100 })
        revenueByCustomer[cid] = invoices.data
          .filter((inv) => inv.status === "paid")
          .reduce((sum, inv) => sum + inv.amount_paid / 100, 0)
      } catch {
        revenueByCustomer[cid] = 0
      }
    })
  )

  const enriched = users.map((u) => {
    const sub = asSub(u.subscriptions)
    return {
      id: u.id,
      first_name: u.first_name,
      last_name: u.last_name,
      email: u.email,
      clinic_name: u.clinic_name,
      clinic_address: u.clinic_address,
      position: u.position,
      phone_number: u.phone_number,
      is_admin: u.is_admin,
      created_at: u.created_at,
      subscription: sub
        ? {
            id: sub.id,
            plan: sub.plan,
            status: sub.status,
            trial_start: sub.trial_start,
            trial_end: sub.trial_end,
            current_period_start: sub.current_period_start,
            current_period_end: sub.current_period_end,
            stripe_subscription_id: sub.stripe_subscription_id,
            stripe_customer_id: sub.stripe_customer_id,
            total_paid: sub.stripe_customer_id ? (revenueByCustomer[sub.stripe_customer_id] ?? 0) : 0,
          }
        : null,
    }
  })

  return <UserManagementClient users={enriched} />
}
