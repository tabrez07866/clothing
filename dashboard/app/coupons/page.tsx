"use client";

import { useEffect, useState } from "react";
import { adminGraphql } from "@/lib/graphql";

type Coupon = {
  id: string;
  code: string;
  discountPercent: number;
  minOrderAmount: string;
  maxUses?: number | null;
  usedCount: number;
  active: boolean;
  expiresAt?: string | null;
};

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [code, setCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadCoupons() {
    try {
      setError("");
      const data = await adminGraphql<{ coupons: Coupon[] }>(`{
        coupons {
          id code discountPercent minOrderAmount maxUses usedCount active expiresAt
        }
      }`);
      setCoupons(data.coupons || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load coupons");
    }
  }

  useEffect(() => {
    loadCoupons();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      await adminGraphql(
        `mutation (
          $code: String!,
          $discountPercent: Int!,
          $minOrderAmount: Float,
          $maxUses: Int,
          $expiresAt: String
        ) {
          createCoupon(
            code: $code,
            discountPercent: $discountPercent,
            minOrderAmount: $minOrderAmount,
            maxUses: $maxUses,
            expiresAt: $expiresAt
          ) {
            coupon { id }
          }
        }`,
        {
          code: code.trim().toUpperCase(),
          discountPercent: parseInt(discountPercent, 10),
          minOrderAmount: parseFloat(minOrderAmount || "0"),
          maxUses: maxUses.trim() ? parseInt(maxUses, 10) : null,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        }
      );
      setCode("");
      setDiscountPercent("10");
      setMinOrderAmount("0");
      setMaxUses("");
      setExpiresAt("");
      loadCoupons();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create coupon");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: string) {
    await adminGraphql(
      `mutation ($id: ID!) { toggleCoupon(id: $id) { coupon { id active } } }`,
      { id }
    );
    loadCoupons();
  }

  async function handleDelete(id: string) {
    await adminGraphql(`mutation ($id: ID!) { deleteCoupon(id: $id) { ok } }`, { id });
    loadCoupons();
  }

  return (
    <main className="mx-auto max-w-5xl p-8 text-zinc-900">
      <h1 className="mb-6 text-2xl font-bold">Promo Codes & Coupons</h1>

      <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Create Promo Code</h2>
        {error && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-5">
          <input
            placeholder="Code (e.g. SAVE15)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold uppercase outline-none focus:border-blue-600"
          />
          <input
            type="number"
            min={1}
            max={90}
            placeholder="Discount %"
            value={discountPercent}
            onChange={(e) => setDiscountPercent(e.target.value)}
            required
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            placeholder="Min Order ($)"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            type="number"
            min={1}
            placeholder="Max Uses (optional)"
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Creating..." : "Create Coupon"}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Min Order</th>
              <th className="px-4 py-3">Usage</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-mono font-bold">{c.code}</td>
                <td className="px-4 py-3">{c.discountPercent}% OFF</td>
                <td className="px-4 py-3">${c.minOrderAmount}</td>
                <td className="px-4 py-3">
                  {c.usedCount} / {c.maxUses ?? "∞"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      c.active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {c.active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    onClick={() => handleToggle(c.id)}
                    className="rounded border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100"
                  >
                    {c.active ? "Disable" : "Enable"}
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {coupons.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-400">
                  No coupons yet. Create one above!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
