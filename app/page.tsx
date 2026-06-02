import Link from 'next/link'
import PublicPageBackground from '@/components/layout/PublicPageBackground'

export default function Home() {
  return (
    <PublicPageBackground>
      <main className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl font-bold text-white mb-4 drop-shadow-sm">
            University Course Registration Portal
          </h1>
          <p className="text-xl text-slate-200 mb-12">
            Streamline and digitalize your course registration process
          </p>

          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/auth/login"
              className="bg-primary-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-primary-700 transition-colors shadow-lg"
            >
              Sign In
            </Link>
            <Link
              href="/auth/signup"
              className="bg-white/95 text-primary-600 px-8 py-3 rounded-lg font-semibold border-2 border-white hover:bg-white transition-colors shadow-lg"
            >
              Request Access
            </Link>
          </div>
          <p className="text-sm text-slate-300 mt-8">
            Portal accounts are created by the registration office after your request is approved.
          </p>
        </div>
      </main>
    </PublicPageBackground>
  )
}
