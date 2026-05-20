"use client"

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts"

type MonthlyPoint = { month: string; revenue: number; signups: number }
type GrowthPoint = { month: string; total: number }
type DistPoint = { name: string; value: number }

type Summary = {
  totalUsers: number
  mrr: number
  totalRevenue12m: number
  conversionRate: number
  recentChurn: number
  activeCount: number
  trialingCount: number
}

const STATUS_COLORS: Record<string, string> = {
  trialing: "#14b8a6",
  active: "#22c55e",
  unlimited: "#a855f7",
  past_due: "#eab308",
  canceled: "#ef4444",
  expired: "#94a3b8",
}

const PLAN_COLORS: Record<string, string> = {
  trial: "#14b8a6",
  weekly: "#6366f1",
  monthly: "#3b82f6",
  yearly: "#0d9488",
  none: "#cbd5e1",
}

function formatCurrency(v: number) {
  return `$${v.toLocaleString("en-AU", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="h-1 bg-gradient-to-r from-teal-600 to-teal-400" />
      <div className="px-6 pt-5 pb-2">
        <p className="text-base font-semibold text-slate-900">{title}</p>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className="px-4 pb-6">{children}</div>
    </div>
  )
}

const CustomTooltipRevenue = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-4 py-3 text-sm">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {p.name === "Revenue" ? formatCurrency(p.value) : p.value}
        </p>
      ))}
    </div>
  )
}

const CustomTooltipPie = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null
  const { name, value } = payload[0]
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-sm">
      <p className="font-medium capitalize">{name.replace("_", " ")}</p>
      <p className="text-slate-500">{value} users</p>
    </div>
  )
}

export default function ReportsClient({
  monthlyData,
  growthData,
  statusData,
  planData,
  summary,
}: {
  monthlyData: MonthlyPoint[]
  growthData: GrowthPoint[]
  statusData: DistPoint[]
  planData: DistPoint[]
  summary: Summary
}) {
  const kpis = [
    {
      label: "Total Users",
      value: summary.totalUsers.toString(),
      sub: `${summary.activeCount} active, ${summary.trialingCount} on trial`,
      color: "text-slate-900",
      bg: "bg-white border-slate-200",
    },
    {
      label: "MRR",
      value: formatCurrency(summary.mrr),
      sub: "monthly recurring revenue",
      color: "text-teal-700",
      bg: "bg-teal-50 border-teal-200",
    },
    {
      label: "Revenue (24m)",
      value: formatCurrency(summary.totalRevenue12m),
      sub: "from Stripe invoices",
      color: "text-indigo-700",
      bg: "bg-indigo-50 border-indigo-200",
    },
    {
      label: "Trial → Paid",
      value: `${summary.conversionRate}%`,
      sub: "conversion rate",
      color: "text-green-700",
      bg: "bg-green-50 border-green-200",
    },
    {
      label: "Churn (30d)",
      value: summary.recentChurn.toString(),
      sub: "canceled or expired",
      color: "text-red-700",
      bg: "bg-red-50 border-red-200",
    },
  ]

  return (
    <div className="flex-1 py-10 px-6 lg:px-10 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
        <p className="text-sm text-slate-400 mt-0.5">Business analytics and subscription insights</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`${k.bg} border rounded-2xl shadow-sm px-5 py-4`}
          >
            <p className={`text-3xl font-bold ${k.color}`}>{k.value}</p>
            <p className="text-sm font-medium text-slate-600 mt-0.5">{k.label}</p>
            <p className="text-xs text-slate-400 mt-1">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Revenue + Signups over time */}
      <SectionCard
        title="Monthly Revenue & Signups"
        subtitle="Last 12 months — revenue from Stripe paid invoices"
      >
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `$${v}`}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltipRevenue />} />
            <Legend
              wrapperStyle={{ fontSize: 12, color: "#64748b", paddingTop: 12 }}
            />
            <Bar
              yAxisId="left"
              dataKey="revenue"
              name="Revenue"
              fill="#0d9488"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
            <Bar
              yAxisId="right"
              dataKey="signups"
              name="New Signups"
              fill="#6366f1"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>

      {/* User growth + distribution row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cumulative growth */}
        <SectionCard
          title="User Growth"
          subtitle="Cumulative total users over last 12 months"
        >
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={growthData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  fontSize: 12,
                  boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
                }}
              />
              <Line
                type="monotone"
                dataKey="total"
                name="Total Users"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#0d9488" }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </SectionCard>

        {/* Status distribution */}
        <SectionCard
          title="Subscription Status"
          subtitle="Current distribution across all users"
        >
          <div className="flex items-center gap-6">
            <ResponsiveContainer width="50%" height={220}>
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {statusData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={STATUS_COLORS[entry.name] ?? "#94a3b8"}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltipPie />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2">
              {statusData.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ background: STATUS_COLORS[d.name] ?? "#94a3b8" }}
                    />
                    <span className="text-slate-600 capitalize">{d.name.replace("_", " ")}</span>
                  </div>
                  <span className="font-semibold text-slate-800">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Plan distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard
          title="Plan Distribution"
          subtitle="Active users by plan type"
        >
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={planData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => v.charAt(0).toUpperCase() + v.slice(1)}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="value" name="Users" radius={[0, 6, 6, 0]} maxBarSize={28}>
                {planData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={PLAN_COLORS[entry.name] ?? "#94a3b8"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>

        {/* Revenue breakdown by plan (estimated) */}
        <SectionCard
          title="Estimated MRR Breakdown"
          subtitle="Based on plan pricing — active paid subscriptions only"
        >
          {(() => {
            const MRR_BY_PLAN: Record<string, number> = {
              weekly: 20 * (52 / 12),
              monthly: 81,
              yearly: 936 / 12,
            }
            const mrrData = planData
              .filter((d) => MRR_BY_PLAN[d.name])
              .map((d) => ({
                name: d.name,
                mrr: Math.round(d.value * MRR_BY_PLAN[d.name] * 100) / 100,
                users: d.value,
              }))
            const totalMrr = mrrData.reduce((s, d) => s + d.mrr, 0)

            if (mrrData.length === 0) {
              return (
                <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
                  No paid subscribers yet
                </div>
              )
            }

            return (
              <div className="space-y-4 pt-2">
                {mrrData.map((d) => {
                  const pct = totalMrr > 0 ? (d.mrr / totalMrr) * 100 : 0
                  return (
                    <div key={d.name}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="capitalize font-medium text-slate-700">{d.name}</span>
                        <span className="text-slate-500">
                          {d.users} user{d.users !== 1 ? "s" : ""} ·{" "}
                          <span className="font-semibold text-slate-800">
                            {formatCurrency(d.mrr)}/mo
                          </span>
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-2 rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            background: PLAN_COLORS[d.name] ?? "#0d9488",
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
                <div className="pt-2 border-t border-slate-100 flex justify-between text-sm">
                  <span className="font-medium text-slate-600">Total Estimated MRR</span>
                  <span className="font-bold text-teal-700">{formatCurrency(totalMrr)}/mo</span>
                </div>
              </div>
            )
          })()}
        </SectionCard>
      </div>
    </div>
  )
}
