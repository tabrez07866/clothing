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
  couponCode?: string;
  discountAmount?: string;
  finalPrice?: string;
  trackingNumber?: string;
  courierName?: string;
  status: string;
  createdAt?: string;
  product: { name: string; price: string; imageUrl?: string };
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [trackingEdits, setTrackingEdits] = useState<
    Record<string, { courier: string; tracking: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  async function loadOrders() {
    const data = await adminGraphql<{ orders: Order[] }>(`{
      orders {
        id customerName phone shippingAddress city pincode
        couponCode discountAmount finalPrice trackingNumber courierName
        status createdAt
        product { name price imageUrl }
      }
    }`);
    const list = data.orders || [];
    setOrders(list);
    const initial: Record<string, { courier: string; tracking: string }> = {};
    for (const o of list) {
      initial[o.id] = {
        courier: o.courierName || "",
        tracking: o.trackingNumber || "",
      };
    }
    setTrackingEdits(initial);
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function updateStatus(
    orderId: string,
    status: string,
    trackingNumber?: string,
    courierName?: string
  ) {
    setSavingId(orderId);
    try {
      await adminGraphql(
        `mutation ($orderId: ID!, $status: String!, $trackingNumber: String, $courierName: String) {
          updateOrderStatus(
            orderId: $orderId,
            status: $status,
            trackingNumber: $trackingNumber,
            courierName: $courierName
          ) { order { id status trackingNumber courierName } }
        }`,
        { orderId, status, trackingNumber, courierName }
      );
      await loadOrders();
    } finally {
      setSavingId(null);
    }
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
            {orders.map((o) => {
              const edit = trackingEdits[o.id] || { courier: "", tracking: "" };
              return (
                <li
                  key={o.id}
                  className="flex flex-wrap items-start justify-between gap-4 py-4 text-sm"
                >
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
                        <span className="font-semibold">#{o.id}</span> ·{" "}
                        <span className="font-semibold">{o.customerName}</span> ordered{" "}
                        <span className="font-medium">{o.product.name}</span> ($
                        {o.finalPrice || o.product.price})
                        {o.couponCode && (
                          <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            {o.couponCode} (-${o.discountAmount})
                          </span>
                        )}
                      </p>
                      {(o.phone || o.shippingAddress || o.city || o.pincode) && (
                        <p className="mt-1 text-xs text-zinc-500">
                          {o.phone && (
                            <span className="mr-2 font-medium text-zinc-700">📞 {o.phone}</span>
                          )}
                          {[o.shippingAddress, o.city, o.pincode].filter(Boolean).join(", ")}
                        </p>
                      )}
                      {o.createdAt && (
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          {new Date(o.createdAt).toLocaleString()}
                        </p>
                      )}

                      {o.status !== "Cancelled" && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Courier (e.g. BlueDart)"
                            value={edit.courier}
                            onChange={(e) =>
                              setTrackingEdits((prev) => ({
                                ...prev,
                                [o.id]: { ...edit, courier: e.target.value },
                              }))
                            }
                            className="w-36 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs outline-none focus:border-blue-600"
                          />
                          <input
                            type="text"
                            placeholder="Tracking ID"
                            value={edit.tracking}
                            onChange={(e) =>
                              setTrackingEdits((prev) => ({
                                ...prev,
                                [o.id]: { ...edit, tracking: e.target.value },
                              }))
                            }
                            className="w-40 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs outline-none focus:border-blue-600"
                          />
                          <button
                            type="button"
                            disabled={savingId === o.id}
                            onClick={() =>
                              updateStatus(o.id, o.status, edit.tracking, edit.courier)
                            }
                            className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                          >
                            {savingId === o.id ? "Saving..." : "Save Tracking"}
                          </button>
                        </div>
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
                          onChange={(e) =>
                            updateStatus(o.id, e.target.value, edit.tracking, edit.courier)
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            o.status === "Delivered"
                              ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                              : o.status === "Shipped"
                              ? "border-blue-300 bg-blue-50 text-blue-700"
                              : o.status === "Confirmed"
                              ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                              : "border-amber-300 bg-amber-50 text-amber-700"
                          }`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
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
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
