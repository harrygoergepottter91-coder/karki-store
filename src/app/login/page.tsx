"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data, error: loginError } =
        await createClient().auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        setError(loginError.message);
        return;
      }

      if (!data.user) {
        setError("We couldn't sign you in. Please check your details and try again.");
        return;
      }

      router.replace("/account");
      router.refresh();
    } catch (loginError) {
      console.error("Login error:", loginError);
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-12 bg-[#090909] text-white">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-10 block text-center text-4xl font-bold tracking-tight">
          KARKI<span className="text-[#e4f11a]">.</span>
        </Link>

        <section className="rounded-2xl border border-white/10 bg-[#151517] p-7 shadow-2xl sm:p-9">
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#e4f11a]">
              YOUR KARKI ACCOUNT
            </p>
            <h1 className="mt-3 text-2xl font-semibold">Welcome back</h1>
            <p className="mt-2 text-sm text-neutral-400">
              Sign in to view your account and orders.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm text-neutral-300">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#090909] px-4 py-3.5 text-sm outline-none transition focus:border-[#e4f11a]"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm text-neutral-300">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#090909] px-4 py-3.5 text-sm outline-none transition focus:border-[#e4f11a]"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#e4f11a] py-3.5 text-sm font-semibold text-black transition hover:bg-[#eff76a] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-neutral-400">
            New to KARKI?{" "}
            <Link href="/signup" className="font-semibold text-[#e4f11a] hover:underline">
              Create an account
            </Link>
          </p>
        </section>

        <Link href="/shop" className="mt-6 block text-center text-sm text-neutral-500 hover:text-white">
          Continue shopping
        </Link>
      </div>
    </main>
  );
}
