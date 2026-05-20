import { createClient as createAdmin } from "@supabase/supabase-js"
import Stripe from "stripe"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { format, subMonths, startOfMonth } from "date-fns"
import Link from "next/link"

function getAdmin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

const PLAN_MRR: Record<string, number> = {
  weekly: 20 * (52 / 12),
  monthly: 81,
  yearly: 936 / 12,
  trial: 0,
}

function StatusBadge({ status, periodEnd }: { status: string; periodEnd?: string | null }) {
  const isUnlimited = periodEnd && new Date(periodEnd).getFullYear() >= 2099
  if (isUnlimited) {
    return <Badge className="bg-purple-100 text-purple-800 font-medium">Unlimited</Badge>
  }
  const map: Record<string, string> = {
    trialing: "bg-teal-100 text-teal-800",
    active: "bg-green-100 text-green-800",
    past_due: "bg-yellow-100 text-yellow-800",
    canceled: "bg-red-100 text-red-800",
    expired: "bg-slate-100 text-slate-700",
  }
  return (
    <Badge className={`${map[status] ?? "bg-slate-100 text-slate-700"} font-medium`}>
      {status.replace("_", " ")}
    </Badge>
  )
}

const asSub = (raw: unknown) => {
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : []
  return arr[0] as any | undefined
}

export default async function AdminOverviewPage() {
  const admin = getAdmin()
  const stripe = new Stripe(process.env.LIVE_STRIPE_SECRET_KEY!)

  const { data: users } = await admin
    .from("profiles")
    .select(`
      id, first_name, last_name, email, clinic_name, created_at,
      subscriptions ( plan, status, trial_end, current_period_end, stripe_customer_id )
    `)
    .order("created_at", { ascending: false })

  const allUsers = users ?? []
  const now = new Date()
  const thisMonthStart = startOfMonth(now).toISOString()
  const lastMonthStart = startOfMonth(subMonths(now, 1)).toISOString()

  const total = allUsers.length
  const trialing = allUsers.filter((u) => asSub(u.subscriptions)?.status === "trialing").length
  const active = allUsers.filter((u) => asSub(u.subscriptions)?.status === "active").length
  const pastDue = allUsers.filter((u) => asSub(u.subscriptions)?.status === "past_due").length
  const canceled = allUsers.filter((u) =>
    ["canceled", "expired"].includes(asSub(u.subscriptions)?.status ?? "")
  ).length
  const newThisMonth = allUsers.filter((u) => u.created_at >= thisMonthStart).length
  const newLastMonth = allUsers.filter(
    (u) => u.created_at >= lastMonthStart && u.created_at < thisMonthStart
  ).length

  // MRR from active subscriptions
  const mrr = allUsers
    .filter((u) => asSub(u.subscriptions)?.status === "active")
    .reduce((sum, u) => sum + (PLAN_MRR[asSub(u.subscriptions)?.plan ?? ""] ?? 0), 0)

  // Total revenue from Stripe (last 12 months)
  let totalRevenue = 0
  try {
    const invoices = await stripe.invoices.list({
      status: "paid",
      limit: 100,
      created: { gte: Math.floor(subMonths(now, 12).getTime() / 1000) },
    })
    totalRevenue = invoices.data.reduce((sum, inv) => sum + inv.amount_paid / 100, 0)
  } catch {
    // non-fatal
  }

  const signupTrend = newLastMonth > 0
    ? Math.round(((newThisMonth - newLastMonth) / newLastMonth) * 100)
    : null

  const stats = [
    { label: "Total Users", value: total, sub: `+${newThisMonth} this month`, color: "text-slate-900", bg: "bg-white border-slate-200" },
    { label: "On Trial", value: trialing, sub: `${total > 0 ? Math.round((trialing / total) * 100) : 0}% of users`, color: "text-teal-700", bg: "bg-teal-50 border-teal-200" },
    { label: "Active Paid", value: active, sub: `${total > 0 ? Math.round((active / total) * 100) : 0}% of users`, color: "text-green-700", bg: "bg-green-50 border-green-200" },
    { label: "Past Due", value: pastDue, sub: "needs attention", color: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200" },
    { label: "Churned", value: canceled, sub: "canceled or expired", color: "text-red-700", bg: "bg-red-50 border-red-200" },
    { label: "MRR", value: `$${mrr.toFixed(0)}`, sub: "monthly recurring", color: "text-purple-700", bg: "bg-purple-50 border-purple-200" },
    {
      label: "Revenue (12m)",
      value: `$${totalRevenue.toFixed(0)}`,
      sub: "from Stripe invoices",
      color: "text-indigo-700",
      bg: "bg-indigo-50 border-indigo-200",
    },
    {
      label: "New This Month",
      value: newThisMonth,
      sub: signupTrend !== null
        ? `${signupTrend >= 0 ? "+" : ""}${signupTrend}% vs last month`
        : "no prior data",
      color: "text-slate-700",
      bg: "bg-white border-slate-200",
    },
  ]

  const recentUsers = allUsers.slice(0, 15)

  return (
    <div className="flex-1 py-10 px-6 lg:px-10 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
          <p className="text-sm text-slate-400 mt-0.5">{format(now, "EEEE, d MMMM yyyy")}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/reports"
            className="text-sm font-medium text-teal-600 hover:text-teal-800 underline underline-offset-2"
          >
            Full Reports →
          </Link>
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
          >
            Manage Users
          </Link>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label} className={`${s.bg} border rounded-2xl shadow-sm`}>
            <CardContent className="pt-5 pb-4 px-5">
              <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-sm font-medium text-slate-600 mt-0.5">{s.label}</p>
              <p className="text-xs text-slate-400 mt-1">{s.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent signups */}
      <Card className="border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-teal-600 to-teal-400" />
        <CardHeader className="pt-6 pb-3 px-6 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold text-slate-900">Recent Signups</CardTitle>
          <Link href="/admin/users" className="text-xs text-teal-600 hover:underline font-medium">
            View all →
          </Link>
        </CardHeader>
        <CardContent className="overflow-x-auto pb-6 px-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-slate-400 text-xs uppercase tracking-wide">
                {["Name", "Email", "Clinic", "Status", "Plan", "Joined"].map((h) => (
                  <th key={h} className="pb-3 px-6 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {recentUsers.map((u) => {
                const sub = asSub(u.subscriptions)
                return (
                  <tr key={u.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                      {u.first_name} {u.last_name}
                    </td>
                    <td className="py-3 px-6 text-slate-500 whitespace-nowrap">{u.email}</td>
                    <td className="py-3 px-6 text-slate-500 whitespace-nowrap">{u.clinic_name}</td>
                    <td className="py-3 px-6">
                      {sub ? (
                        <StatusBadge status={sub.status} periodEnd={sub.current_period_end} />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3 px-6 capitalize text-slate-500">{sub?.plan ?? "—"}</td>
                    <td className="py-3 px-6 text-slate-400 whitespace-nowrap">
                      {format(new Date(u.created_at), "d MMM yyyy")}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
