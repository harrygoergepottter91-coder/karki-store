
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setLoading(true);
    setError("");

    const supabase = createClient();

    try {
      // Authenticate with Supabase.
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (loginError || !data.user) {
        setError("Invalid email or password.");
        return;
      }

      // Check the user's admin role.
      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();

      if (profileError || profile?.role !== "admin") {
        await supabase.auth.signOut();
        setError("Access denied. This account is not an administrator.");
        return;
      }

      // Admin verified.
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-12 bg-[#090909] text-white">
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold tracking-tight">
            KARKI<span className="text-emerald-400">.</span>
          </h1>

          <p className="text-sm text-neutral-500 mt-3">
            ADMINISTRATION PORTAL
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-7 sm:p-9 shadow-2xl">

          <div className="mb-8">
            <h2 className="text-2xl font-semibold">
              Welcome back
            </h2>

            <p className="text-sm text-neutral-400 mt-2">
              Sign in to manage your KARKI store.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">

            <div>
              <label className="block text-sm text-neutral-300 mb-2">
                Email address
              </label>

              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full rounded-xl bg-[#090909] border border-white/10 px-4 py-3.5 text-sm outline-none focus:border-emerald-400 transition"
              />
            </div>

            <div>
              <label className="block text-sm text-neutral-300 mb-2">
                Password
              </label>

              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl bg-[#090909] border border-white/10 px-4 py-3.5 text-sm outline-none focus:border-emerald-400 transition"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-400 text-black font-semibold py-3.5 text-sm hover:bg-emerald-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Signing in..." : "Sign in to dashboard"}
            </button>

          </form>

          <p className="text-center text-xs text-neutral-600 mt-8">
            KARKI Admin Portal · Authorized access only
          </p>

        </div>

        <p className="text-center text-xs text-neutral-600 mt-6">
         © 2026 KARKI. All rights reserved.
        </p>

      </div>
    </main>
  );
}
