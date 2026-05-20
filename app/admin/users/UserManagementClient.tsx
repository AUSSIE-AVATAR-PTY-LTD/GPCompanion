"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { format, differenceInDays } from "date-fns"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"

type Subscription = {
  id: string
  plan: string
  status: string
  trial_start: string | null
  trial_end: string | null
  current_period_start: string | null
  current_period_end: string | null
  stripe_subscription_id: string | null
  stripe_customer_id: string | null
  total_paid: number
}

type User = {
  id: string
  first_name: string
  last_name: string
  email: string
  clinic_name: string
  clinic_address: string
  position: string
  phone_number: string
  is_admin: boolean
  created_at: string
  subscription: Subscription | null
}

const STATUS_STYLES: Record<string, string> = {
  trialing: "bg-teal-100 text-teal-800",
  active: "bg-green-100 text-green-800",
  past_due: "bg-yellow-100 text-yellow-800",
  canceled: "bg-red-100 text-red-800",
  expired: "bg-slate-100 text-slate-700",
}

function StatusBadge({ status, periodEnd }: { status: string; periodEnd?: string | null }) {
  const isUnlimited = periodEnd && new Date(periodEnd).getFullYear() >= 2099
  if (isUnlimited) {
    return <Badge className="bg-purple-100 text-purple-800 font-medium">Unlimited</Badge>
  }
  return (
    <Badge className={`${STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700"} font-medium`}>
      {status.replace("_", " ")}
    </Badge>
  )
}

const TRIAL_PRESETS = [7, 14, 30, 60, 90]
const ACTIVATE_PRESETS = [7, 14, 30, 90, 180, 365]
const RESET_TRIAL_PRESETS = [14, 30, 60]

type ActionTab =
  | "extend_trial"
  | "activate"
  | "set_unlimited"
  | "reset_trial"
  | "cancel"
  | "set_plan"

export default function UserManagementClient({ users }: { users: User[] }) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [activeTab, setActiveTab] = useState<ActionTab>("extend_trial")
  const [trialDays, setTrialDays] = useState(30)
  const [customTrialDays, setCustomTrialDays] = useState("")
  const [activateDays, setActivateDays] = useState(30)
  const [customActivateDays, setCustomActivateDays] = useState("")
  const [resetDays, setResetDays] = useState(30)
  const [newPlan, setNewPlan] = useState("monthly")
  const [loading, setLoading] = useState(false)

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return users.filter((u) => {
      const matchSearch =
        !q ||
        `${u.first_name} ${u.last_name} ${u.email} ${u.clinic_name}`
          .toLowerCase()
          .includes(q)
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "unlimited"
          ? u.subscription?.current_period_end &&
            new Date(u.subscription.current_period_end).getFullYear() >= 2099
          : u.subscription?.status === statusFilter)
      return matchSearch && matchStatus
    })
  }, [users, search, statusFilter])

  async function callAction(body: Record<string, unknown>) {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? "Request failed")
      toast.success("Subscription updated successfully")
      setSelectedUser(null)
      router.refresh()
    } catch (err: any) {
      toast.error(err.message ?? "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  function handleAction() {
    if (!selectedUser) return
    const userId = selectedUser.id

    switch (activeTab) {
      case "extend_trial": {
        const days = customTrialDays ? parseInt(customTrialDays) : trialDays
        if (!days || days < 1) return toast.error("Enter a valid number of days")
        callAction({ action: "extend_trial", userId, days })
        break
      }
      case "activate": {
        const days = customActivateDays ? parseInt(customActivateDays) : activateDays
        if (!days || days < 1) return toast.error("Enter a valid number of days")
        callAction({ action: "activate", userId, days })
        break
      }
      case "set_unlimited":
        callAction({ action: "set_unlimited", userId })
        break
      case "reset_trial":
        callAction({ action: "set_trialing", userId, days: resetDays })
        break
      case "cancel":
        callAction({ action: "cancel", userId })
        break
      case "set_plan":
        callAction({ action: "set_plan", userId, plan: newPlan })
        break
    }
  }

  const now = new Date()

  return (
    <div className="flex-1 py-10 px-6 lg:px-10 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users</h1>
          <p className="text-sm text-slate-400 mt-0.5">{users.length} total users</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <Input
            placeholder="Search name, email, clinic…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 border-slate-200 rounded-xl"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48 border-slate-200 rounded-xl">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="trialing">Trialing</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="unlimited">Unlimited</SelectItem>
            <SelectItem value="past_due">Past Due</SelectItem>
            <SelectItem value="canceled">Canceled</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
          </SelectContent>
        </Select>
        <p className="self-center text-sm text-slate-400">{filtered.length} shown</p>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-teal-600 to-teal-400" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-slate-400 text-xs uppercase tracking-wide">
                {[
                  "Name",
                  "Email",
                  "Clinic",
                  "Status",
                  "Plan",
                  "Trial / Renews",
                  "Total Paid",
                  "Joined",
                  "",
                ].map((h) => (
                  <th key={h} className="py-3 px-4 font-medium whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map((u) => {
                const sub = u.subscription
                const trialEnd = sub?.trial_end ? new Date(sub.trial_end) : null
                const periodEnd = sub?.current_period_end
                  ? new Date(sub.current_period_end)
                  : null
                const isUnlimited = periodEnd && periodEnd.getFullYear() >= 2099
                const daysLeft = trialEnd ? differenceInDays(trialEnd, now) : null

                return (
                  <tr
                    key={u.id}
                    className="hover:bg-teal-50/30 transition-colors cursor-pointer"
                    onClick={() => {
                      setSelectedUser(u)
                      setActiveTab("extend_trial")
                      setCustomTrialDays("")
                      setCustomActivateDays("")
                    }}
                  >
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {u.first_name} {u.last_name}
                      {u.is_admin && (
                        <span className="ml-1.5 text-xs text-teal-600 font-semibold">(admin)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{u.email}</td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{u.clinic_name}</td>
                    <td className="py-3 px-4">
                      {sub ? (
                        <StatusBadge
                          status={sub.status}
                          periodEnd={sub.current_period_end}
                        />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-500">{sub?.plan ?? "—"}</td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {isUnlimited ? (
                        <span className="text-purple-600 font-medium">∞ Unlimited</span>
                      ) : sub?.status === "trialing" && trialEnd ? (
                        <span className={daysLeft !== null && daysLeft < 7 ? "text-red-500" : ""}>
                          {format(trialEnd, "d MMM yyyy")}
                          {daysLeft !== null && (
                            <span className="text-xs text-slate-400 ml-1">
                              ({Math.max(0, daysLeft)}d left)
                            </span>
                          )}
                        </span>
                      ) : periodEnd ? (
                        format(periodEnd, "d MMM yyyy")
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">
                      {(sub?.total_paid ?? 0) > 0 ? (
                        `$${sub!.total_paid.toFixed(2)}`
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                      {format(new Date(u.created_at), "d MMM yy")}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs text-teal-600 font-medium hover:underline">
                        Manage →
                      </span>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 text-sm">
                    No users match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User management modal */}
      <Dialog open={!!selectedUser} onOpenChange={(o) => !o && setSelectedUser(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedUser && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold text-slate-900">
                  {selectedUser.first_name} {selectedUser.last_name}
                </DialogTitle>
                <p className="text-sm text-slate-400">{selectedUser.email}</p>
              </DialogHeader>

              {/* User info */}
              <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-xl text-sm mt-2">
                <InfoRow label="Clinic" value={selectedUser.clinic_name} />
                <InfoRow label="Position" value={selectedUser.position} />
                <InfoRow label="Phone" value={selectedUser.phone_number} />
                <InfoRow
                  label="Joined"
                  value={format(new Date(selectedUser.created_at), "d MMMM yyyy")}
                />
                <InfoRow label="Clinic Address" value={selectedUser.clinic_address} />
                {selectedUser.subscription?.stripe_customer_id && (
                  <InfoRow
                    label="Stripe Customer"
                    value={selectedUser.subscription.stripe_customer_id}
                    mono
                  />
                )}
              </div>

              {/* Subscription summary */}
              {selectedUser.subscription && (
                <div className="flex flex-wrap items-center gap-3 px-1">
                  <StatusBadge
                    status={selectedUser.subscription.status}
                    periodEnd={selectedUser.subscription.current_period_end}
                  />
                  <span className="text-sm text-slate-500 capitalize">
                    {selectedUser.subscription.plan} plan
                  </span>
                  {(selectedUser.subscription.total_paid ?? 0) > 0 && (
                    <span className="text-sm font-semibold text-slate-700">
                      ${selectedUser.subscription.total_paid.toFixed(2)} total paid
                    </span>
                  )}
                  {selectedUser.subscription.trial_end &&
                    selectedUser.subscription.status === "trialing" && (
                      <span className="text-sm text-slate-500">
                        Trial ends{" "}
                        {format(new Date(selectedUser.subscription.trial_end), "d MMM yyyy")}
                      </span>
                    )}
                  {selectedUser.subscription.current_period_end &&
                    selectedUser.subscription.status === "active" &&
                    new Date(selectedUser.subscription.current_period_end).getFullYear() < 2099 && (
                      <span className="text-sm text-slate-500">
                        Renews{" "}
                        {format(
                          new Date(selectedUser.subscription.current_period_end),
                          "d MMM yyyy"
                        )}
                      </span>
                    )}
                </div>
              )}

              {/* Action tabs */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2 px-1">
                  Actions
                </p>
                <div className="flex flex-wrap gap-2 mb-4">
                  {(
                    [
                      { key: "extend_trial", label: "Extend Trial" },
                      { key: "activate", label: "Activate" },
                      { key: "set_unlimited", label: "Set Unlimited" },
                      { key: "reset_trial", label: "Reset to Trial" },
                      { key: "set_plan", label: "Change Plan" },
                      { key: "cancel", label: "Cancel" },
                    ] as { key: ActionTab; label: string }[]
                  ).map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        activeTab === key
                          ? key === "cancel"
                            ? "bg-red-600 text-white"
                            : "bg-teal-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Action panels */}
                <div className="bg-slate-50 rounded-xl p-4 space-y-4">
                  {activeTab === "extend_trial" && (
                    <ActionPanel
                      title="Extend Trial"
                      description="Add days to the user's trial. If they are not currently trialing, this will reset them to a trial status from today."
                    >
                      <DayPresets
                        presets={TRIAL_PRESETS}
                        selected={trialDays}
                        onSelect={(d) => { setTrialDays(d); setCustomTrialDays("") }}
                        custom={customTrialDays}
                        onCustom={setCustomTrialDays}
                      />
                    </ActionPanel>
                  )}

                  {activeTab === "activate" && (
                    <ActionPanel
                      title="Manual Activate"
                      description="Force-activate this user for a set number of days without requiring a Stripe subscription."
                    >
                      <DayPresets
                        presets={ACTIVATE_PRESETS}
                        selected={activateDays}
                        onSelect={(d) => { setActivateDays(d); setCustomActivateDays("") }}
                        custom={customActivateDays}
                        onCustom={setCustomActivateDays}
                      />
                    </ActionPanel>
                  )}

                  {activeTab === "set_unlimited" && (
                    <ActionPanel
                      title="Set Unlimited Access"
                      description="Grant this user unlimited access indefinitely. Their status will be set to active with no expiry date. This overrides any Stripe billing."
                      variant="purple"
                    />
                  )}

                  {activeTab === "reset_trial" && (
                    <ActionPanel
                      title="Reset to Trial"
                      description="Reset the user back to a fresh trial period starting today."
                    >
                      <div className="flex flex-wrap gap-2">
                        {RESET_TRIAL_PRESETS.map((d) => (
                          <button
                            key={d}
                            onClick={() => setResetDays(d)}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                              resetDays === d
                                ? "bg-teal-600 text-white"
                                : "bg-white border border-slate-200 text-slate-600 hover:border-teal-300"
                            }`}
                          >
                            {d} days
                          </button>
                        ))}
                      </div>
                    </ActionPanel>
                  )}

                  {activeTab === "set_plan" && (
                    <ActionPanel
                      title="Change Plan Label"
                      description="Update the plan label in the database. This does not affect Stripe billing — use Stripe's dashboard for billing changes."
                    >
                      <Select value={newPlan} onValueChange={setNewPlan}>
                        <SelectTrigger className="w-48 bg-white border-slate-200 rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="weekly">Weekly ($20/wk)</SelectItem>
                          <SelectItem value="monthly">Monthly ($81/mo)</SelectItem>
                          <SelectItem value="yearly">Yearly ($936/yr)</SelectItem>
                          <SelectItem value="trial">Trial</SelectItem>
                        </SelectContent>
                      </Select>
                    </ActionPanel>
                  )}

                  {activeTab === "cancel" && (
                    <ActionPanel
                      title="Cancel Subscription"
                      description="This will set the user's status to canceled and, if they have a Stripe subscription, cancel it immediately. This cannot be undone from here."
                      variant="red"
                    />
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 mt-4">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedUser(null)}
                    className="rounded-xl"
                  >
                    Close
                  </Button>
                  <Button
                    onClick={handleAction}
                    disabled={loading}
                    className={`rounded-xl font-semibold ${
                      activeTab === "cancel"
                        ? "bg-red-600 hover:bg-red-700 text-white"
                        : activeTab === "set_unlimited"
                        ? "bg-purple-600 hover:bg-purple-700 text-white"
                        : "bg-teal-600 hover:bg-teal-700 text-white"
                    }`}
                  >
                    {loading ? "Saving…" : "Apply"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div>
      <p className="text-xs text-slate-400 font-medium">{label}</p>
      <p className={`text-slate-700 mt-0.5 truncate ${mono ? "font-mono text-xs" : "text-sm"}`}>
        {value}
      </p>
    </div>
  )
}

function ActionPanel({
  title,
  description,
  children,
  variant = "teal",
}: {
  title: string
  description: string
  children?: React.ReactNode
  variant?: "teal" | "red" | "purple"
}) {
  const border = variant === "red"
    ? "border-red-200 bg-red-50"
    : variant === "purple"
    ? "border-purple-200 bg-purple-50"
    : "border-teal-100 bg-white"
  return (
    <div className={`rounded-xl border p-4 space-y-3 ${border}`}>
      <div>
        <p className="text-sm font-semibold text-slate-800">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
      {children}
    </div>
  )
}

function DayPresets({
  presets,
  selected,
  onSelect,
  custom,
  onCustom,
}: {
  presets: number[]
  selected: number
  onSelect: (d: number) => void
  custom: string
  onCustom: (v: string) => void
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {presets.map((d) => (
          <button
            key={d}
            onClick={() => onSelect(d)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
              selected === d && !custom
                ? "bg-teal-600 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:border-teal-300"
            }`}
          >
            +{d} days
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          placeholder="Custom days…"
          value={custom}
          onChange={(e) => onCustom(e.target.value)}
          className="w-36 h-8 text-sm border-slate-200 rounded-lg"
          min={1}
          max={3650}
        />
        {custom && (
          <span className="text-xs text-slate-400">
            Custom: {custom} days
          </span>
        )}
      </div>
    </div>
  )
}
