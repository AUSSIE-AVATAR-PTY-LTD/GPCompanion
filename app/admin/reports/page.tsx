import { createClient as createAdmin } from "@supabase/supabase-js"
import Stripe from "stripe"
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns"
import ReportsClient from "./ReportsClient"

function getAdmin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

const asSub = (raw: unknown): any | undefined => {
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : []
  return arr[0]
}

const PLAN_MRR: Record<string, number> = {
  weekly: 20 * (52 / 12),
  monthly: 81,
  yearly: 936 / 12,
  trial: 0,
}

export default async function AdminReportsPage() {
  const admin = getAdmin()
  const stripe = new Stripe(process.env.LIVE_STRIPE_SECRET_KEY!)
  const now = new Date()

  // Fetch all users
  const { data: rawUsers } = await admin
    .from("profiles")
    .select("id, created_at, subscriptions ( plan, status, trial_end, current_period_end, stripe_customer_id )")
    .order("created_at", { ascending: true })

  const users = rawUsers ?? []

  // Fetch all paid Stripe invoices (last 24 months)
  let allInvoices: { created: number; amount_paid: number }[] = []
  try {
    const cutoff = Math.floor(subMonths(now, 24).getTime() / 1000)
    let hasMore = true
    let startingAfter: string | undefined = undefined
    while (hasMore) {
      const page = await stripe.invoices.list({
        status: "paid",
        created: { gte: cutoff },
        limit: 100,
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      })
      allInvoices.push(...page.data.map((inv) => ({ created: inv.created, amount_paid: inv.amount_paid })))
      hasMore = page.has_more
      if (page.data.length > 0) startingAfter = page.data[page.data.length - 1].id
    }
  } catch {
    // non-fatal
  }

  // Build last 12 months labels
  const months12 = Array.from({ length: 12 }, (_, i) => {
    const d = subMonths(now, 11 - i)
    return {
      key: format(d, "yyyy-MM"),
      label: format(d, "MMM yy"),
      start: startOfMonth(d).toISOString(),
      end: endOfMonth(d).toISOString(),
    }
  })

  // Revenue by month
  const revenueMap: Record<string, number> = {}
  for (const inv of allInvoices) {
    const key = format(new Date(inv.created * 1000), "yyyy-MM")
    revenueMap[key] = (revenueMap[key] ?? 0) + inv.amount_paid / 100
  }

  // Signups by month
  const signupMap: Record<string, number> = {}
  for (const u of users) {
    const key = format(new Date(u.created_at), "yyyy-MM")
    signupMap[key] = (signupMap[key] ?? 0) + 1
  }

  // Cumulative users (running total)
  const monthlyData = months12.map((m) => ({
    month: m.label,
    revenue: Math.round((revenueMap[m.key] ?? 0) * 100) / 100,
    signups: signupMap[m.key] ?? 0,
  }))

  // Cumulative user growth (all time, by month up to now)
  let cumulative = 0
  const growthData = months12.map((m) => {
    cumulative += signupMap[m.key] ?? 0
    return { month: m.label, total: cumulative }
  })

  // Current subscription status distribution
  const statusCounts: Record<string, number> = {
    trialing: 0,
    active: 0,
    unlimited: 0,
    past_due: 0,
    canceled: 0,
    expired: 0,
  }
  for (const u of users) {
    const sub = asSub(u.subscriptions)
    if (!sub) continue
    const isUnlimited =
      sub.current_period_end && new Date(sub.current_period_end).getFullYear() >= 2099
    if (isUnlimited) {
      statusCounts.unlimited++
    } else {
      statusCounts[sub.status] = (statusCounts[sub.status] ?? 0) + 1
    }
  }
  const statusData = Object.entries(statusCounts)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }))

  // Plan distribution
  const planCounts: Record<string, number> = {}
  for (const u of users) {
    const sub = asSub(u.subscriptions)
    const plan = sub?.plan ?? "none"
    planCounts[plan] = (planCounts[plan] ?? 0) + 1
  }
  const planData = Object.entries(planCounts)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }))

  // MRR
  const mrr = users
    .filter((u) => asSub(u.subscriptions)?.status === "active")
    .reduce((sum, u) => sum + (PLAN_MRR[asSub(u.subscriptions)?.plan ?? ""] ?? 0), 0)

  // Total revenue (12 months)
  const totalRevenue12m = allInvoices.reduce((s, inv) => s + inv.amount_paid / 100, 0)

  // Trial → active conversion (users who are now active or were active)
  const totalStartedTrial = users.filter((u) => {
    const sub = asSub(u.subscriptions)
    return sub && (sub.status !== "trialing" || sub.trial_end)
  }).length
  const converted = users.filter((u) => asSub(u.subscriptions)?.status === "active").length
  const conversionRate =
    totalStartedTrial > 0 ? Math.round((converted / totalStartedTrial) * 100) : 0

  // Churn: canceled+expired in last 30 days
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const { count: recentChurn } = await admin
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .in("status", ["canceled", "expired"])
    .gte("updated_at", thirtyDaysAgo)

  const summary = {
    totalUsers: users.length,
    mrr: Math.round(mrr * 100) / 100,
    totalRevenue12m: Math.round(totalRevenue12m * 100) / 100,
    conversionRate,
    recentChurn: recentChurn ?? 0,
    activeCount: statusCounts.active + statusCounts.unlimited,
    trialingCount: statusCounts.trialing,
  }

  return (
    <ReportsClient
      monthlyData={monthlyData}
      growthData={growthData}
      statusData={statusData}
      planData={planData}
      summary={summary}
    />
  )
}
