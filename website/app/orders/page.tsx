"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Package, Truck, XCircle } from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import { Loader } from "@/components/Loader";

type Order = {
  id: string;
  status: string;
  createdAt: string;
  trackingNumber?: string;
  courierName?: string;
  couponCode?: string;
  discountAmount?: string;
  finalPrice?: string;
  shippingAddress?: string;
  city?: string;
  pincode?: string;
  product: { id?: string; name: string; price: string; imageUrl?: string | null };
};

const STEPS = ["Pending", "Confirmed", "Shipped", "Delivered"] as const;

function getStepIndex(status: string) {
  const idx = STEPS.indexOf(status as (typeof STEPS)[number]);
  return idx === -1 ? 0 : idx;
}

export default function TrackOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggedInUser, setLoggedInUser] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function loadOrders() {
    try {
      setLoading(true);
      setError("");
      const data = await graphqlRequest<{ myOrders: Order[] }>(`{
        myOrders {
          id
          status
          createdAt
          trackingNumber
          courierName
          couponCode
          discountAmount
          finalPrice
          shippingAddress
          city
          pincode
          product { id name price imageUrl }
        }
      }`);
      setOrders(data.myOrders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load orders");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const token = localStorage.getItem("customer_token");
    const username = localStorage.getItem("customer_username");
    if (token && username) {
      setLoggedInUser(username);
      loadOrders();
    } else {
      setLoading(false);
    }
  }, []);

  async function cancelOrder(orderId: string) {
    try {
      setCancellingId(orderId);
      setError("");
      await graphqlRequest(
        `mutation ($orderId: ID!) {
          cancelOrder(orderId: $orderId) {
            order { id status }
          }
        }`,
        { orderId }
      );
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel order");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <main className="w-full px-4 py-10 font-sans sm:px-8 lg:px-14">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-sm text-stone-600 hover:underline">
          ← Back to Store
        </Link>
        <div className="mt-4 mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900 sm:text-3xl">
            {loggedInUser ? `Orders for ${loggedInUser}` : "My Orders"}
          </h1>
          {loggedInUser && (
            <Link
              href="/account"
              className="rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:border-stone-900"
            >
              Saved Address →
            </Link>
          )}
        </div>

        {error && (
          <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>
        )}

        {!loggedInUser ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
            <Package className="mx-auto mb-3 h-10 w-10 text-stone-400" />
            <h2 className="text-lg font-semibold text-stone-900">Sign in to view your orders</h2>
            <p className="mt-1 text-sm text-stone-500">
              Track live delivery status, courier details, and order history.
            </p>
            <Link
              href="/login?next=/orders"
              className="mt-5 inline-block rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-700"
            >
              Sign In
            </Link>
          </div>
        ) : loading ? (
          <div className="flex justify-center py-12">
            <Loader size="lg" label="Loading your orders..." />
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <p className="text-sm text-stone-500">You haven&apos;t placed any orders yet.</p>
            <Link
              href="/collections/all"
              className="mt-4 inline-block rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white"
            >
              Shop All
            </Link>
          </div>
        ) : (
          <ul className="space-y-4">
            {orders.map((o) => {
              const isCancelled = o.status === "Cancelled";
              const activeStep = getStepIndex(o.status);

              return (
                <li
                  key={o.id}
                  className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-4">
                      {o.product.imageUrl ? (
                        <Link href={o.product.id ? `/products/${o.product.id}` : "#"}>
                          <img
                            src={o.product.imageUrl}
                            alt={o.product.name}
                            className="h-16 w-16 shrink-0 rounded-xl bg-stone-100 object-cover"
                          />
                        </Link>
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-[10px] text-stone-400">
                          No img
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-400">
                          Order #{o.id} · {new Date(o.createdAt).toLocaleDateString()}
                        </p>
                        <p className="truncate text-base font-bold text-stone-900">
                          {o.product.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold text-stone-900">
                            ${o.finalPrice || o.product.price}
                          </span>
                          {o.couponCode && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              {o.couponCode} (-${o.discountAmount})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isCancelled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                          <XCircle className="h-3.5 w-3.5" />
                          Cancelled
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                          {o.status}
                        </span>
                      )}

                      {o.status === "Pending" && (
                        <button
                          onClick={() => cancelOrder(o.id)}
                          disabled={cancellingId === o.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-70"
                        >
                          {cancellingId === o.id ? (
                            <>
                              <Loader size="sm" />
                              <span>Cancelling...</span>
                            </>
                          ) : (
                            "Cancel"
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Order Tracking Stepper */}
                  {!isCancelled && (
                    <div className="mt-5 border-t border-stone-100 pt-4">
                      <div className="grid grid-cols-4 gap-2">
                        {STEPS.map((step, idx) => {
                          const completed = idx <= activeStep;
                          return (
                            <div key={step} className="flex flex-col items-center text-center">
                              <div className="flex w-full items-center">
                                <div
                                  className={`h-0.5 flex-1 ${
                                    idx === 0
                                      ? "bg-transparent"
                                      : idx <= activeStep
                                      ? "bg-emerald-500"
                                      : "bg-stone-200"
                                  }`}
                                />
                                <div
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                    completed
                                      ? "bg-emerald-600 text-white"
                                      : "bg-stone-200 text-stone-500"
                                  }`}
                                >
                                  {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                                </div>
                                <div
                                  className={`h-0.5 flex-1 ${
                                    idx === STEPS.length - 1
                                      ? "bg-transparent"
                                      : idx < activeStep
                                      ? "bg-emerald-500"
                                      : "bg-stone-200"
                                  }`}
                                />
                              </div>
                              <span
                                className={`mt-1.5 text-[11px] font-medium ${
                                  completed ? "text-stone-900" : "text-stone-400"
                                }`}
                              >
                                {step}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {(o.courierName || o.trackingNumber) && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-700">
                          <Truck className="h-4 w-4 text-amber-700" />
                          {o.courierName && (
                            <span className="font-semibold">{o.courierName}</span>
                          )}
                          {o.trackingNumber && (
                            <span className="font-mono text-stone-600">
                              Tracking ID: {o.trackingNumber}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
