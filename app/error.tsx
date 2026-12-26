"use client";

import Link from "next/link";
import { useEffect } from "react";

type ErrorPageProps = {
  error: unknown;
  retry: () => void;
};

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-6">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-gray-900">
          This page could not be loaded
        </h1>

        <p className="mt-4 text-sm leading-6 text-gray-600">
          Something went wrong while loading your information. Try again, and
          contact your supervisor if the problem continues.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="text-sm font-medium text-brand-strong underline-offset-4 hover:text-brand hover:underline"
          >
            Return to the portal
          </Link>
        </div>
      </div>
    </main>
  );
}
