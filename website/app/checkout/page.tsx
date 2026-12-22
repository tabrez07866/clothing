"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Printer } from "lucide-react";
import { useCart, type CartItem } from "@/context/CartContext";
import { graphqlRequest } from "@/lib/graphql";
import { trackEvent } from "@/lib/analytics";
import { Loader } from "@/components/Loader";

type OrderReceipt = {
    orderIds: string[];
    items: CartItem[];
    subtotal: number;
    discountAmount: number;
    couponCode?: string;
    total: number;
    fullName: string;
    phone: string;
    address: string;
    city: string;
    pincode: string;
};

export default function CheckoutPage() {
    const router = useRouter();
    const { cart, total, clearCart } = useCart();

    const [fullName, setFullName] = useState("");
    const [phone, setPhone] = useState("");
    const [address, setAddress] = useState("");
    const [city, setCity] = useState("");
    const [pincode, setPincode] = useState("");
    const [saveAddress, setSaveAddress] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
    const [couponInput, setCouponInput] = useState("");
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponError, setCouponError] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState<{
        code: string;
        discountPercent: number;
        discountAmount: number;
        finalTotal: number;
    } | null>(null);

    const payableTotal = appliedCoupon ? appliedCoupon.finalTotal : total;

    useEffect(() => {
        const token = localStorage.getItem("customer_token");
        if (!token) {
            router.push("/login?next=/checkout");
            return;
        }
        const savedName = localStorage.getItem("customer_username");
        if (savedName) setFullName(savedName);

        graphqlRequest<{
            myProfile: {
                fullName: string;
                phone: string;
                shippingAddress: string;
                city: string;
                pincode: string;
            };
        }>(`{ myProfile { fullName phone shippingAddress city pincode } }`)
            .then((data) => {
                const p = data.myProfile;
                if (!p) return;
                if (p.fullName) setFullName(p.fullName);
                if (p.phone) setPhone(p.phone);
                if (p.shippingAddress) setAddress(p.shippingAddress);
                if (p.city) setCity(p.city);
                if (p.pincode) setPincode(p.pincode);
            })
            .catch(() => {
                // Ignore if profile not yet created
            });
    }, [router]);

    async function handleApplyCoupon() {
        if (!couponInput.trim()) return;
        try {
            setCouponLoading(true);
            setCouponError("");
            const data = await graphqlRequest<{
                validateCoupon: {
                    valid: boolean;
                    message: string;
                    code: string;
                    discountPercent: number;
                    discountAmount: number;
                    finalTotal: number;
                };
            }>(
                `query ($code: String!, $subtotal: Float!) {
                  validateCoupon(code: $code, subtotal: $subtotal) {
                    valid message code discountPercent discountAmount finalTotal
                  }
                }`,
                { code: couponInput.trim(), subtotal: total }
            );
            if (!data.validateCoupon.valid) {
                setAppliedCoupon(null);
                setCouponError(data.validateCoupon.message);
                return;
            }
            setAppliedCoupon(data.validateCoupon);
        } catch (err) {
            setCouponError(err instanceof Error ? err.message : "Could not apply coupon");
        } finally {
            setCouponLoading(false);
        }
    }

    async function handlePlaceOrder(e: React.FormEvent) {
        e.preventDefault();
        if (cart.length === 0) return;

        try {
            setSubmitting(true);
            setError("");

            const createdOrderIds: string[] = [];
            for (const item of cart) {
                for (let i = 0; i < item.quantity; i++) {
                    const orderRes = await graphqlRequest<{
                        createOrder: { order: { id: string } };
                    }>(
                        `mutation (
              $productId: ID!,
              $customerName: String,
              $phone: String,
              $shippingAddress: String,
              $city: String,
              $pincode: String,
              $couponCode: String
            ) {
              createOrder(
                productId: $productId,
                customerName: $customerName,
                phone: $phone,
                shippingAddress: $shippingAddress,
                city: $city,
                pincode: $pincode,
                couponCode: $couponCode
              ) {
                order { id }
              }
            }`,
                        {
                            productId: item.productId,
                            customerName: fullName.trim(),
                            phone: phone.trim(),
                            shippingAddress: address.trim(),
                            city: city.trim(),
                            pincode: pincode.trim(),
                            couponCode: appliedCoupon?.code || "",
                        }
                    );
                    if (orderRes.createOrder?.order?.id) {
                        createdOrderIds.push(orderRes.createOrder.order.id);
                    }
                }
            }

            if (saveAddress) {
                graphqlRequest(
                    `mutation ($fullName: String, $phone: String, $shippingAddress: String, $city: String, $pincode: String) {
                      updateMyProfile(fullName: $fullName, phone: $phone, shippingAddress: $shippingAddress, city: $city, pincode: $pincode) {
                        profile { id }
                      }
                    }`,
                    {
                        fullName: fullName.trim(),
                        phone: phone.trim(),
                        shippingAddress: address.trim(),
                        city: city.trim(),
                        pincode: pincode.trim(),
                    }
                ).catch(() => {});
            }

            trackEvent("purchase", {
                transaction_id: createdOrderIds[0] || `ORD-${Date.now()}`,
                currency: "USD",
                value: payableTotal,
                coupon: appliedCoupon?.code || undefined,
                items: cart.map((item) => ({
                    item_id: item.productId,
                    item_name: item.name,
                    item_variant: item.variantLabel,
                    price: Number(item.price),
                    quantity: item.quantity,
                })),
            });

            setReceipt({
                orderIds: createdOrderIds,
                items: [...cart],
                subtotal: total,
                discountAmount: appliedCoupon?.discountAmount || 0,
                couponCode: appliedCoupon?.code,
                total: payableTotal,
                fullName: fullName.trim(),
                phone: phone.trim(),
                address: address.trim(),
                city: city.trim(),
                pincode: pincode.trim(),
            });

            clearCart();
            window.dispatchEvent(new Event("products_refresh"));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not place order");
        } finally {
            setSubmitting(false);
        }
    }

    if (receipt) {
        return (
            <main className="w-full px-4 py-12 sm:px-8 lg:px-14">
                <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-10">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-6">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                                <CheckCircle2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
                                    Order Confirmed
                                </p>
                                <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900">
                                    Thank you, {receipt.fullName}!
                                </h1>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-900 print:hidden"
                        >
                            <Printer className="h-3.5 w-3.5" />
                            Print Receipt
                        </button>
                    </div>

                    <div className="mt-5 grid gap-4 rounded-2xl bg-stone-50 p-4 text-xs text-stone-600 sm:grid-cols-2">
                        <div>
                            <p className="font-semibold text-stone-900">Order Reference</p>
                            <p className="mt-0.5 font-mono">
                                {receipt.orderIds.map((id) => `#${id}`).join(", ")}
                            </p>
                            <p className="mt-2 font-semibold text-stone-900">Estimated Delivery</p>
                            <p className="mt-0.5">2–4 business days</p>
                        </div>
                        <div>
                            <p className="font-semibold text-stone-900">Shipping To</p>
                            <p className="mt-0.5">{receipt.fullName}</p>
                            <p>{receipt.phone}</p>
                            <p>
                                {receipt.address}, {receipt.city} {receipt.pincode}
                            </p>
                        </div>
                    </div>

                    <ul className="mt-5 divide-y divide-stone-100 text-sm">
                        {receipt.items.map((item) => (
                            <li key={item.key} className="flex items-center justify-between gap-3 py-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    {item.imageUrl && (
                                        <img
                                            src={item.imageUrl}
                                            alt={item.name}
                                            className="h-11 w-11 rounded-lg bg-stone-100 object-cover"
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <p className="truncate font-medium text-stone-900">{item.name}</p>
                                        <p className="text-xs text-stone-500">
                                            Qty: {item.quantity}
                                            {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                                        </p>
                                    </div>
                                </div>
                                <span className="font-semibold text-stone-900">
                                    ${(Number(item.price) * item.quantity).toFixed(2)}
                                </span>
                            </li>
                        ))}
                    </ul>

                    <div className="mt-4 space-y-1.5 border-t border-stone-200 pt-4 text-sm">
                        <div className="flex justify-between text-stone-600">
                            <span>Subtotal</span>
                            <span>${receipt.subtotal.toFixed(2)}</span>
                        </div>
                        {receipt.discountAmount > 0 && (
                            <div className="flex justify-between text-emerald-700">
                                <span>Discount ({receipt.couponCode})</span>
                                <span>-${receipt.discountAmount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between pt-1 text-base font-bold text-stone-900">
                            <span>Total Paid / Payable</span>
                            <span>${receipt.total.toFixed(2)}</span>
                        </div>
                    </div>

                    <div className="mt-7 flex flex-wrap gap-3 print:hidden">
                        <Link
                            href="/orders"
                            className="flex-1 rounded-full bg-stone-900 py-3 text-center text-sm font-semibold text-white transition hover:bg-stone-700"
                        >
                            Track My Orders
                        </Link>
                        <Link
                            href="/collections/all"
                            className="flex-1 rounded-full border border-stone-300 py-3 text-center text-sm font-semibold text-stone-800 transition hover:border-stone-900"
                        >
                            Continue Shopping
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    if (cart.length === 0) {
        return (
            <main className="mx-auto max-w-3xl px-6 py-16 text-center">
                <h1 className="text-2xl font-bold text-stone-900">Your cart is empty</h1>
                <Link
                    href="/"
                    className="mt-4 inline-block rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white"
                >
                    Back to Shop
                </Link>
            </main>
        );
    }

    return (
        <main className="w-full px-4 py-10 sm:px-8 lg:px-14">
            <h1 className="mb-8 font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
                Checkout
            </h1>

            <div className="grid gap-8 md:grid-cols-3">
                {/* Left: Shipping Address Form */}
                <form
                    onSubmit={handlePlaceOrder}
                    className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 md:col-span-2"
                >
                    <h2 className="text-lg font-semibold text-stone-900">
                        Shipping Details
                    </h2>

                    {error && (
                        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                            {error}
                        </p>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <input
                            required
                            placeholder="Full Name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                        />
                        <input
                            required
                            type="tel"
                            placeholder="Phone Number"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                        />
                    </div>

                    <textarea
                        required
                        rows={3}
                        placeholder="Street Address, House / Flat No., Landmark"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                        <input
                            required
                            placeholder="City"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                        />
                        <input
                            required
                            placeholder="Pincode / ZIP"
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value)}
                            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-stone-600">
                        <input
                            type="checkbox"
                            checked={saveAddress}
                            onChange={(e) => setSaveAddress(e.target.checked)}
                            className="rounded border-stone-300"
                        />
                        <span>Save this address to my account for faster checkout</span>
                    </label>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-700 py-3 text-sm font-semibold tracking-wide text-white uppercase transition hover:bg-amber-800 disabled:bg-amber-300"
                    >
                        {submitting ? (
                            <>
                                <Loader size="sm" />
                                <span>Placing Order...</span>
                            </>
                        ) : (
                            `Place Order ($${payableTotal.toFixed(2)})`
                        )}
                    </button>
                </form>

                {/* Right: Order Summary */}
                <aside className="h-fit rounded-2xl border border-stone-200 bg-white p-6">
                    <h2 className="mb-4 text-lg font-semibold text-stone-900">
                        Order Summary
                    </h2>
                    <ul className="divide-y divide-stone-100 text-sm">
                        {cart.map((item) => (
                            <li key={item.key} className="flex items-center justify-between gap-3 py-2.5">
                                <div className="flex min-w-0 items-center gap-3">
                                    {item.imageUrl ? (
                                        <img
                                            src={item.imageUrl}
                                            alt={item.name}
                                            className="h-12 w-12 shrink-0 rounded-lg bg-stone-100 object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[10px] text-stone-400">
                                            No img
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <p className="truncate font-medium text-stone-900">{item.name}</p>
                                        <p className="text-xs text-stone-500">
                                            Qty: {item.quantity}
                                            {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                                        </p>
                                    </div>
                                </div>
                                <span className="shrink-0 font-semibold text-stone-900">
                                    ${(Number(item.price) * item.quantity).toFixed(2)}
                                </span>
                            </li>
                        ))}
                    </ul>
                    {/* Promo Code Box */}
                    <div className="mt-4 border-t border-stone-100 pt-4">
                        <div className="flex gap-2">
                            <input
                                type="text"
                                placeholder="Promo code"
                                value={couponInput}
                                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                                className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium uppercase focus:border-stone-900 focus:outline-none"
                            />
                            {appliedCoupon ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAppliedCoupon(null);
                                        setCouponInput("");
                                        setCouponError("");
                                    }}
                                    className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                                >
                                    Remove
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={handleApplyCoupon}
                                    disabled={couponLoading || !couponInput.trim()}
                                    className="rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-700 disabled:opacity-50"
                                >
                                    {couponLoading ? "..." : "Apply"}
                                </button>
                            )}
                        </div>
                        {couponError && (
                            <p className="mt-1.5 text-xs text-red-600">{couponError}</p>
                        )}
                        {appliedCoupon && (
                            <p className="mt-1.5 text-xs font-medium text-emerald-700">
                                {appliedCoupon.code} applied ({appliedCoupon.discountPercent}% OFF)
                            </p>
                        )}
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-stone-200 pt-4 text-sm">
                        <div className="flex justify-between text-stone-600">
                            <span>Subtotal</span>
                            <span>${total.toFixed(2)}</span>
                        </div>
                        {appliedCoupon && (
                            <div className="flex justify-between text-emerald-700">
                                <span>Discount ({appliedCoupon.code})</span>
                                <span>-${appliedCoupon.discountAmount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between pt-1 text-base font-bold text-stone-900">
                            <span>Total</span>
                            <span>${payableTotal.toFixed(2)}</span>
                        </div>
                    </div>
                </aside>
            </div>
        </main>
    );
}