"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

export default function AdminLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError("Invalid email or password.");
      setLoading(false);
      return;
    }

    router.push("/admin");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EC] px-4 py-6 sm:px-6">
      <div className="w-full max-w-sm rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-md shadow-[#25BDB8]/5 sm:p-7">

        {/* Brand */}
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#111111] text-lg font-bold text-[#25F4EE]">
            H
          </div>

          <h1 className="text-xl font-bold text-[#111111]">
            Health Focus
          </h1>

          <p className="mt-1 text-xs text-gray-500">
            Administration Portal
          </p>
        </div>

        {/* Welcome */}
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-[#111111]">
            Welcome back
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Sign in to manage your store.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Email address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/20"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#25BDB8] py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE] active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-5 border-t border-gray-100 pt-4 text-center">
          <p className="text-[11px] text-gray-400">
            Secure administrator access only.
          </p>

          <p className="mt-2 text-[11px] font-medium text-gray-500">
            Health Focus <span className="text-[#25BDB8]">·</span> Your health. Our focus.
          </p>
        </div>
      </div>
    </main>
  );
}
