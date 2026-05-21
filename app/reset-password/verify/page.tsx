import { Suspense } from "react"
import { Navbar } from "@/components/navbar"
import { VerifyCodeForm } from "./VerifyCodeForm"

export default function VerifyCodePage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-teal-50 to-white">
      <Navbar />
      <main className="flex-1 flex items-center justify-center py-12 px-4">
        <Suspense fallback={null}>
          <VerifyCodeForm />
        </Suspense>
      </main>
    </div>
  )
}
