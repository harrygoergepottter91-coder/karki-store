"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmationRequired, setConfirmationRequired] = useState(false);

  const handleSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setConfirmationRequired(false);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { data, error: signupError } = await createClient().auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });

      if (signupError) {
        setError(signupError.message);
        return;
      }

      if (!data.user) {
        setError("Unable to create your account. Please try again.");
        return;
      }

      if (data.session) {
        router.replace("/account");
        router.refresh();
      } else {
        setConfirmationRequired(true);
      }
    } catch (signupError) {
      console.error("Signup error:", signupError);
      setError("Unable to create your account right now. Please try again.");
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
              JOIN KARKI
            </p>
            <h1 className="mt-3 text-2xl font-semibold">Create your account</h1>
            <p className="mt-2 text-sm text-neutral-400">
              Keep track of your orders and delivery details.
            </p>
          </div>

          {confirmationRequired ? (
            <div role="status" className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-neutral-300">
              Your account is almost ready. Check your email for a confirmation link, then sign in.
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-5">
              <div>
                <label htmlFor="full-name" className="mb-2 block text-sm text-neutral-300">
                  Full name
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#090909] px-4 py-3.5 text-sm outline-none transition focus:border-[#e4f11a]"
                />
              </div>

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
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#090909] px-4 py-3.5 text-sm outline-none transition focus:border-[#e4f11a]"
                />
              </div>

              <div>
                <label htmlFor="confirm-password" className="mb-2 block text-sm text-neutral-300">
                  Confirm password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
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
                {loading ? "Creating account..." : "Create account"}
              </button>
            </form>
          )}

          <p className="mt-7 text-center text-sm text-neutral-400">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#e4f11a] hover:underline">
              Sign in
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
