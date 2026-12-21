"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { graphqlRequest } from "@/lib/graphql";
import { useCart } from "@/context/CartContext";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isRegister, setIsRegister] = useState(
    searchParams.get("mode") === "register"
  );
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { openCart } = useCart();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister) {
        const data = await graphqlRequest<{ customerRegister: { token: string; username: string } }>(
          `mutation ($username: String!, $password: String!, $email: String) {
            customerRegister(username: $username, password: $password, email: $email) {
              token
              username
            }
          }`,
          { username, password, email }
        );
        localStorage.setItem("customer_token", data.customerRegister.token);
        localStorage.setItem("customer_username", data.customerRegister.username);
      } else {
        const data = await graphqlRequest<{ customerLogin: { token: string; username: string } }>(
          `mutation ($username: String!, $password: String!) {
            customerLogin(username: $username, password: $password) {
              token
              username
            }
          }`,
          { username, password }
        );
        localStorage.setItem("customer_token", data.customerLogin.token);
        localStorage.setItem("customer_username", data.customerLogin.username);
      }
      window.dispatchEvent(new Event("customer_auth_change"));
      const rawNext = searchParams.get("next") || searchParams.get("redirect") || "/";
      const safeNext =
        rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
      if (rawNext === "checkout") {
        openCart();
      }
      router.push(safeNext);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h1 className="mb-4 font-[family-name:var(--font-display)] text-2xl font-bold">
            {isRegister ? "Create Account" : "Customer Login"}
          </h1>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-stone-900"
            />
            {isRegister && (
              <input
                placeholder="Email (optional)"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-stone-900"
              />
            )}
            <input
              placeholder="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-stone-900"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-stone-900 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:bg-stone-400"
            >
              {loading ? "Please wait..." : isRegister ? "Sign Up" : "Log In"}
            </button>
          </form>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <button
            type="button"
            onClick={() => setIsRegister(!isRegister)}
            className="mt-4 text-xs font-medium text-amber-800 hover:underline"
          >
            {isRegister ? "Already have an account? Log in" : "New here? Create an account"}
          </button>
        </div>
      </main>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm">Loading...</p>}>
      <LoginContent />
    </Suspense>
  );
}
