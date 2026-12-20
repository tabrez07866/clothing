"use client";
import { useEffect, useState } from "react";
import { adminGraphql } from "@/lib/graphql";

type Order = {
  id: string;
  customerName: string;
  phone?: string;
  shippingAddress?: string;
  city?: string;
  pincode?: string;
  status: string;
  createdAt?: string;
  product: { name: string; price: string; imageUrl?: string };
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);

  async function loadOrders() {
    const data = await adminGraphql<{ orders: Order[] }>(`{
      orders {
        id customerName phone shippingAddress city pincode status createdAt
        product { name price imageUrl }
      }
    }`);
    setOrders(data.orders || []);
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function updateStatus(orderId: string, status: string) {
    await adminGraphql(
      `mutation ($orderId: ID!, $status: String!) {
        updateOrderStatus(orderId: $orderId, status: $status) { order { id status } }
      }`,
      { orderId, status }
    );
    loadOrders();
  }

  async function cancelOrder(orderId: string) {
    await adminGraphql(
      `mutation ($orderId: ID!) {
        cancelOrder(orderId: $orderId) { order { id status } }
      }`,
      { orderId }
    );
    loadOrders();
  }

  return (
    <main className="mx-auto max-w-5xl p-8 text-zinc-900">
      <h1 className="mb-6 text-2xl font-bold">Orders ({orders.length})</h1>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        {orders.length === 0 ? (
          <p className="text-sm text-zinc-500">No orders yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-start justify-between gap-4 py-4 text-sm">
                <div className="flex items-start gap-3">
                  {o.product.imageUrl && (
                    <img
                      src={o.product.imageUrl}
                      alt={o.product.name}
                      className="h-12 w-12 shrink-0 rounded-lg bg-zinc-100 object-cover"
                    />
                  )}
                  <div>
                    <p>
                      <span className="font-semibold">{o.customerName}</span> ordered{" "}
                      <span className="font-medium">{o.product.name}</span> (${o.product.price})
                    </p>
                    {(o.phone || o.shippingAddress || o.city || o.pincode) && (
                      <p className="mt-1 text-xs text-zinc-500">
                        {o.phone && <span className="mr-2 font-medium text-zinc-700">📞 {o.phone}</span>}
                        {[o.shippingAddress, o.city, o.pincode].filter(Boolean).join(", ")}
                      </p>
                    )}
                    {o.createdAt && (
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {new Date(o.createdAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {o.status === "Cancelled" ? (
                    <span className="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                      Cancelled
                    </span>
                  ) : (
                    <>
                      <select
                        value={o.status}
                        onChange={(e) => updateStatus(o.id, e.target.value)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                          o.status === "Delivered"
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                            : o.status === "Shipped"
                            ? "border-blue-300 bg-blue-50 text-blue-700"
                            : "border-amber-300 bg-amber-50 text-amber-700"
                        }`}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                      {o.status !== "Delivered" && (
                        <button
                          onClick={() => cancelOrder(o.id)}
                          className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
