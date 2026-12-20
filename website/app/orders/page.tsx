"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { graphqlRequest } from "@/lib/graphql";
import { Loader } from "@/components/Loader";

type Order = {
    id: string;
    status: string;
    createdAt: string;
    product: { id?: string; name: string; price: string; imageUrl?: string | null };
};

export default function TrackOrdersPage() {
    const [customerName, setCustomerName] = useState("");
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [loggedInUser, setLoggedInUser] = useState<string | null>(null);
    const [cancellingId, setCancellingId] = useState<string | null>(null);
    const [error, setError] = useState("");

    async function loadOrders(nameArg?: string) {
        try {
            setLoading(true);
            setError("");
            const data = await graphqlRequest<{ myOrders: Order[] }>(
                `query ($customerName: String) {
                  myOrders(customerName: $customerName) {
                    id
                    status
                    createdAt
                    product { id name price imageUrl }
                  }
                }`,
                nameArg ? { customerName: nameArg } : {}
            );
            setOrders(data.myOrders);
            setSearched(true);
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
        }
    }, []);

    async function findOrders(e: React.FormEvent) {
        e.preventDefault();
        loadOrders(customerName.trim());
    }

    async function cancelOrder(orderId: string) {
        try {
            setCancellingId(orderId);
            setError("")
            await graphqlRequest(
                `mutation($orderId:ID!){
                   cancelOrder(orderId:$orderId){
                     order {
                       id
                       status
                     }
                   }
                }`, {
                orderId
            }
            );
            const data = await graphqlRequest<{ myOrders: Order[] }>(
                `query($customerName:String!){
                   myOrders(customerName:$customerName){
                     id
                     status
                     createdAt
                     product {
                       id
                       name
                       price
                       imageUrl
                     }
                   }
                }`,
                { customerName: customerName.trim() }
            );
            setOrders(data.myOrders);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not cancel order");
        } finally {
            setCancellingId(null);
        }
    }

    return (
        <main className="w-full px-4 py-10 font-sans sm:px-8 lg:px-14">
            <Link href="/" className="text-sm text-zinc-600 hover:underline">
                ← Back to Store
            </Link>
            <h1 className="mt-4 mb-6 text-2xl font-bold">
                {loggedInUser ? `Orders for ${loggedInUser}` : "Track Your Orders"}
            </h1>

            {!loggedInUser && (
                <form onSubmit={findOrders} className="mb-6 flex gap-2">
                    <input
                        placeholder="Enter your name (e.g. Guest)"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        required
                        className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                    >
                        {loading ? "Searching..." : "Track Orders"}
                    </button>
                </form>
            )}

            {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

            {loading ? (
                <div className="flex justify-center py-12">
                    <Loader size="lg" label="Loading your orders..." />
                </div>
            ) : searched && orders.length === 0 ? (
                <p className="text-sm text-zinc-500">No orders found for "{customerName}".</p>
            ) : (
                <ul className="space-y-3">
                    {orders.map((o) => (
                        <li key={o.id} className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4">
                            <div className="flex min-w-0 items-center gap-3.5">
                                {o.product.imageUrl ? (
                                    <img
                                        src={o.product.imageUrl}
                                        alt={o.product.name}
                                        className="h-14 w-14 shrink-0 rounded-lg bg-zinc-100 object-cover"
                                    />
                                ) : (
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-[10px] text-zinc-400">
                                        No img
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <p className="truncate font-semibold">{o.product.name}</p>
                                    <p className="text-sm text-zinc-500">${o.product.price}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold">
                                    {o.status}
                                </span>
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
                        </li>
                    ))}
                </ul>
            )}
        </main>
    );
}