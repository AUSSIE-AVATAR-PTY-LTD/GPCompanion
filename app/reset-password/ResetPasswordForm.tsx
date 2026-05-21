"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function ResetPasswordForm() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) return setError("Please enter your email address.")
    setLoading(true)
    setError(null)

    await fetch("/api/auth/reset-password/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: trimmed }),
    })

    // Always redirect — don't reveal if email exists
    router.push(`/reset-password/verify?email=${encodeURIComponent(trimmed)}`)
  }

  return (
    <Card className="w-full max-w-md border border-teal-100 rounded-2xl shadow-lg overflow-hidden">
      <div className="h-1.5 bg-gradient-to-r from-teal-600 to-teal-400" />
      <CardHeader className="text-center pt-8 pb-2">
        <div className="w-14 h-14 bg-teal-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
          </svg>
        </div>
        <CardTitle className="text-2xl text-slate-900">Forgot your password?</CardTitle>
        <CardDescription className="text-slate-500">
          Enter your email and we&apos;ll send you a 6-digit reset code.
        </CardDescription>
      </CardHeader>
      <CardContent className="pb-8 pt-6 px-8">
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-slate-700 font-medium">Email Address</Label>
            <Input
              id="email"
              type="email"
              placeholder="jane@clinic.com.au"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="border-teal-100 focus:border-teal-400 rounded-lg h-11"
              required
            />
          </div>

          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-teal-600 hover:bg-teal-700 text-white h-11 rounded-lg font-medium shadow-sm"
          >
            {loading ? "Sending…" : "Send Reset Code"}
          </Button>

          <p className="text-center text-sm text-slate-500">
            Remember your password?{" "}
            <Link href="/login" className="text-teal-600 hover:text-teal-700 hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
