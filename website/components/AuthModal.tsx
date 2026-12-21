"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import { Loader } from "@/components/Loader";

export function AuthModal({
  isOpen,
  onClose,
  onSuccess,
  title = "Sign in to continue",
  subtitle = "Log in or create a free account without leaving this page.",
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  title?: string;
  subtitle?: string;
}) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister) {
        const data = await graphqlRequest<{
          customerRegister: { token: string; username: string };
        }>(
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
        const data = await graphqlRequest<{
          customerLogin: { token: string; username: string };
        }>(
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
      setUsername("");
      setEmail("");
      setPassword("");
      onClose();
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl sm:p-7"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900">
          {isRegister ? "Create Account" : title}
        </h2>
        <p className="mt-1 text-xs text-stone-500">{subtitle}</p>

        <div className="mt-4 grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setIsRegister(false);
              setError("");
            }}
            className={`rounded-lg py-2 transition ${
              !isRegister ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegister(true);
              setError("");
            }}
            className={`rounded-lg py-2 transition ${
              isRegister ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && (
            <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600">{error}</p>
          )}

          <input
            required
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
          />

          {isRegister && (
            <input
              type="email"
              placeholder="Email (optional)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
            />
          )}

          <input
            required
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
          />

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-3 text-xs font-semibold tracking-wide text-white uppercase transition hover:bg-amber-800 disabled:bg-stone-400"
          >
            {loading ? (
              <>
                <Loader size="sm" />
                <span>Please wait...</span>
              </>
            ) : isRegister ? (
              "Sign Up & Save"
            ) : (
              "Sign In & Continue"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
