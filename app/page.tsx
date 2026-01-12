import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            University Course Registration Portal
          </h1>
          <p className="text-xl text-gray-600 mb-12">
            Streamline and digitalize your course registration process
          </p>
          
          <div className="flex gap-4 justify-center">
            <Link
              href="/auth/signup"
              className="bg-primary-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-primary-700 transition-colors"
            >
              Create Account
            </Link>
            <Link
              href="/auth/login"
              className="bg-white text-primary-600 px-8 py-3 rounded-lg font-semibold border-2 border-primary-600 hover:bg-primary-50 transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

