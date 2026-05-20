import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createClient as createAdmin } from "@supabase/supabase-js"
import AdminSidebar from "./AdminSidebar"

export const metadata = { title: "Admin — GP Companion" }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const admin = createAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const { data: profile } = await admin
    .from("profiles")
    .select("is_admin, first_name, last_name")
    .eq("id", user.id)
    .single()

  if (!profile?.is_admin) redirect("/")

  return (
    <div className="min-h-screen flex bg-slate-50">
      <AdminSidebar adminName={`${profile.first_name} ${profile.last_name}`} />
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {children}
      </div>
    </div>
  )
}
