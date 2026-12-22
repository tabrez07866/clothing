"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { adminGraphql } from "@/lib/graphql";

type Stats = { totalProducts: number; totalOrders: number; totalRevenue: number };
type Order = { id: string; customerName: string; status: string; product: { name: string; price: string } };
type LowStockProduct = { id: string; name: string; stock: number; price: string };
type ActiveCart = {
  id: string;
  customerUsername: string;
  totalItems: number;
  subtotal: number;
  updatedAt: string;
  items: { quantity: number; product: { name: string } }[];
};

export default function DashboardPage() {
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [stats, setStats] = useState<Stats>({ totalProducts: 0, totalOrders: 0, totalRevenue: 0 });
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [lowStock, setLowStock] = useState<LowStockProduct[]>([]);
  const [activeCarts, setActiveCarts] = useState<ActiveCart[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem("admin_token");
    if (saved) setToken(saved);
  }, []);

  async function loadOverview() {
    try {
      const data = await adminGraphql<{
        stats: Stats;
        orders: Order[];
        lowStockProducts: LowStockProduct[];
        activeCarts: ActiveCart[];
      }>(`{
        stats { totalProducts totalOrders totalRevenue }
        orders { id customerName status product { name price } }
        lowStockProducts(threshold: 5) { id name stock price }
        activeCarts {
          id customerUsername totalItems subtotal updatedAt
          items { quantity product { name } }
        }
      }`);
      setStats(data.stats || { totalProducts: 0, totalOrders: 0, totalRevenue: 0 });
      setRecentOrders(data.orders || []);
      setLowStock(data.lowStockProducts || []);
      setActiveCarts(data.activeCarts || []);
    } catch {
      logout();
    }
  }

  async function quickRestock(p: LowStockProduct) {
    await adminGraphql(
      `mutation ($id: ID!, $stock: Int!) {
        updateProduct(id: $id, stock: $stock) { product { id stock } }
      }`,
      { id: p.id, stock: p.stock + 5 }
    );
    loadOverview();
  }

  useEffect(() => {
    if (token) loadOverview();
  }, [token]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    try {
      const data = await adminGraphql<{ login: { token: string } }>(
        `mutation ($username: String!, $password: String!) {
          login(username: $username, password: $password) { token }
        }`,
        { username, password }
      );
      const newToken = data.login?.token;
      if (newToken) {
        localStorage.setItem("admin_token", newToken);
        setToken(newToken);
        window.dispatchEvent(new Event("admin_auth_change"));
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed");
    }
  }

  function logout() {
    localStorage.removeItem("admin_token");
    setToken(null);
    window.dispatchEvent(new Event("admin_auth_change"));
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-100 p-4 text-zinc-900">
        <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="mb-4 text-xl font-bold">Admin Login</h1>
          <form onSubmit={handleLogin} className="flex flex-col gap-3">
            <input
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <input
              placeholder="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-600 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Log In
            </button>
          </form>
          {authError && <p className="mt-3 text-sm text-red-600">{authError}</p>}
        </div>
      </div>
    );
  }

  const pendingCount = recentOrders.filter((o) => o.status === "Pending").length;

  return (
    <main className="mx-auto max-w-5xl p-8 text-zinc-900">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard Overview</h1>
        <button
          onClick={logout}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-zinc-50"
        >
          Logout
        </button>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Link
          href="/products"
          className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-blue-400 hover:shadow-md"
        >
          <p className="text-xs font-medium uppercase text-zinc-500">Total Products</p>
          <p className="mt-1 text-2xl font-bold">{stats.totalProducts}</p>
        </Link>
        <Link
          href="/orders"
          className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-blue-400 hover:shadow-md"
        >
          <p className="text-xs font-medium uppercase text-zinc-500">Total Orders</p>
          <p className="mt-1 text-2xl font-bold">{stats.totalOrders}</p>
        </Link>
        <Link
          href="/orders"
          className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-blue-400 hover:shadow-md"
        >
          <p className="text-xs font-medium uppercase text-zinc-500">Pending Orders</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{pendingCount}</p>
        </Link>
        <Link
          href="/orders"
          className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-blue-400 hover:shadow-md"
        >
          <p className="text-xs font-medium uppercase text-zinc-500">Total Revenue</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">${stats.totalRevenue.toFixed(2)}</p>
        </Link>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Recent Orders</h2>
          <Link href="/orders" className="text-sm font-medium text-blue-600 hover:underline">
            View all →
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <p className="text-sm text-zinc-500">No orders yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {recentOrders.slice(0, 5).map((o) => (
              <li key={o.id} className="flex items-center justify-between py-2.5 text-sm">
                <span>
                  <strong>{o.customerName}</strong> ordered {o.product.name} (${o.product.price})
                </span>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium">
                  {o.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {/* Low-Stock Alerts */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">Low-Stock Alerts ({lowStock.length})</h2>
            <Link href="/products" className="text-xs font-medium text-blue-600 hover:underline">
              Manage Products →
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="text-sm text-emerald-600">All products have healthy stock (5+).</p>
          ) : (
            <ul className="divide-y divide-zinc-100 text-sm">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-zinc-900">{p.name}</p>
                    <p
                      className={`text-xs font-semibold ${
                        p.stock === 0 ? "text-red-600" : "text-amber-600"
                      }`}
                    >
                      {p.stock === 0 ? "Sold out" : `Only ${p.stock} left`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickRestock(p)}
                    className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    +5 Stock
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Active / Abandoned Customer Carts */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">Active Customer Carts ({activeCarts.length})</h2>
          {activeCarts.length === 0 ? (
            <p className="text-sm text-zinc-500">No active customer carts right now.</p>
          ) : (
            <ul className="divide-y divide-zinc-100 text-sm">
              {activeCarts.map((c) => (
                <li key={c.id} className="py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900">{c.customerUsername}</span>
                    <span className="font-semibold text-emerald-700">${c.subtotal.toFixed(2)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {c.totalItems} {c.totalItems === 1 ? "item" : "items"}:{" "}
                    {c.items.map((i) => `${i.product.name} (x${i.quantity})`).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
