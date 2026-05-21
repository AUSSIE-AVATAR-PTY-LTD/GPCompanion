"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function VerifyCodeForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const email = searchParams.get("email") ?? ""

  const [digits, setDigits] = useState(["", "", "", "", "", ""])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  const handleDigit = (index: number, value: string) => {
    // Handle paste of full code
    if (value.length === 6 && /^\d{6}$/.test(value)) {
      const newDigits = value.split("")
      setDigits(newDigits)
      inputRefs.current[5]?.focus()
      return
    }
    const digit = value.replace(/\D/g, "").slice(-1)
    const newDigits = [...digits]
    newDigits[index] = digit
    setDigits(newDigits)
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const code = digits.join("")
    if (code.length !== 6) return setError("Please enter all 6 digits.")
    setLoading(true)
    setError(null)

    const res = await fetch("/api/auth/reset-password/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code }),
    })
    const json = await res.json()

    if (!res.ok) {
      setError(json.error ?? "Invalid code. Please try again.")
      setDigits(["", "", "", "", "", ""])
      inputRefs.current[0]?.focus()
      setLoading(false)
      return
    }

    router.push(`/reset-password/confirm?token=${json.resetToken}`)
  }

  const handleResend = async () => {
    setResending(true)
    await fetch("/api/auth/reset-password/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
    setResending(false)
    setResent(true)
    setDigits(["", "", "", "", "", ""])
    setError(null)
    inputRefs.current[0]?.focus()
    setTimeout(() => setResent(false), 5000)
  }

  return (
    <Card className="w-full max-w-md border border-teal-100 rounded-2xl shadow-lg overflow-hidden">
      <div className="h-1.5 bg-gradient-to-r from-teal-600 to-teal-400" />
      <CardHeader className="text-center pt-8 pb-2">
        <div className="w-14 h-14 bg-teal-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <CardTitle className="text-2xl text-slate-900">Check your email</CardTitle>
        <CardDescription className="text-slate-500 mt-1">
          We sent a 6-digit code to{" "}
          <span className="font-medium text-slate-700">{email || "your email"}</span>.
          <br />It expires in 15 minutes.
        </CardDescription>
      </CardHeader>
      <CardContent className="pb-8 pt-6 px-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 6-digit input boxes */}
          <div className="flex justify-center gap-2">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => { inputRefs.current[i] = el }}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={d}
                onChange={(e) => handleDigit(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                className={`w-11 h-14 text-center text-2xl font-bold rounded-xl border-2 outline-none transition-all
                  ${d ? "border-teal-400 bg-teal-50 text-teal-800" : "border-slate-200 bg-white text-slate-900"}
                  focus:border-teal-500 focus:ring-2 focus:ring-teal-200`}
              />
            ))}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 flex items-center gap-2">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </div>
          )}

          {resent && (
            <p className="text-center text-sm text-teal-600 font-medium">
              A new code has been sent.
            </p>
          )}

          <Button
            type="submit"
            disabled={loading || digits.join("").length !== 6}
            className="w-full bg-teal-600 hover:bg-teal-700 text-white h-11 rounded-lg font-medium shadow-sm"
          >
            {loading ? "Verifying…" : "Verify Code"}
          </Button>

          <div className="text-center space-y-2">
            <p className="text-sm text-slate-500">
              Didn&apos;t receive it?{" "}
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="text-teal-600 hover:text-teal-700 hover:underline font-medium disabled:opacity-50"
              >
                {resending ? "Sending…" : "Resend code"}
              </button>
            </p>
            <p className="text-sm">
              <Link href="/reset-password" className="text-slate-400 hover:text-slate-600 hover:underline">
                ← Use a different email
              </Link>
            </p>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
