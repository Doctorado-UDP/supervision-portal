import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-6">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-gray-900">
          Page not found
        </h1>

        <p className="mt-4 text-sm leading-6 text-gray-600">
          This page does not exist, or your account does not have access to it.
        </p>

        <Link
          href="/dashboard"
          className="mt-6 inline-block rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong"
        >
          Return to the portal
        </Link>
      </div>
    </main>
  );
}
