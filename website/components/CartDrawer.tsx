"use client";
import { useState } from "react";
import { useCart } from "@/context/CartContext";
import { graphqlRequest } from "@/lib/graphql";
import { trackEvent } from "@/lib/analytics";
import { useRouter } from "next/navigation";

export function CartDrawer() {
  const { cart, isCartOpen, closeCart, updateCartQty, removeFromCart, clearCart, totalItems, total } =
    useCart();
  const [customerName, setCustomerName] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const router = useRouter();

  if (!isCartOpen) return null;

  const loggedInUser =
    typeof window !== "undefined" ? localStorage.getItem("customer_username") : null;

  // async function checkout() {
  //   const token = localStorage.getItem("customer_token");
  //   if (!token) {
  //     closeCart();
  //     router.push("/login?next=checkout");
  //     return;
  //   }
  //   try {
  //     setCheckingOut(true);
  //     setError("");
  //     setStatus("");
  //     for (const item of cart) {
  //       for (let i = 0; i < item.quantity; i++) {
  //         await graphqlRequest(
  //           `mutation ($productId: ID!, $customerName: String) {
  //             createOrder(productId: $productId, customerName: $customerName) {
  //               order { id }
  //             }
  //           }`,
  //           {
  //             productId: item.productId,
  //             customerName: loggedInUser || customerName.trim() || "Guest",
  //           }
  //         );
  //       }
  //     }
  //     trackEvent("purchase", {
  //       transaction_id: `ORD-${Date.now()}`,
  //       currency: "USD",
  //       value: total,
  //       items: cart.map((item) => ({
  //         item_id: item.productId,
  //         item_name: item.name,
  //         item_variant: item.variantLabel,
  //         price: Number(item.price),
  //         quantity: item.quantity,
  //       })),
  //     });
  //     clearCart();
  //     setStatus("Order placed successfully!");
  //     window.dispatchEvent(new Event("products_refresh"));
  //   } catch (err) {
  //     setError(err instanceof Error ? err.message : "Checkout failed");
  //   } finally {
  //     setCheckingOut(false);
  //   }
  // }

  function goToCheckout() {
    const token = localStorage.getItem("customer_token");
    closeCart();
    if (!token) {
      router.push("/login?next=/checkout");
      return;
    }
    trackEvent("begin_checkout", {
      currency: "USD",
      value: total,
      items: cart.map((item) => ({
        item_id: item.productId,
        item_name: item.name,
        item_variant: item.variantLabel,
        price: Number(item.price),
        quantity: item.quantity,
      })),
    });
    router.push("/checkout");
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={closeCart}
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FAF8F5] shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-stone-900">
            Your Cart ({totalItems})
          </h2>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="rounded-lg border border-stone-200 px-2.5 py-1 text-sm font-semibold text-stone-600 hover:bg-stone-100"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {error && <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
          {status && (
            <p className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
              {status}
            </p>
          )}

          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-stone-500">Your cart is currently empty.</p>
            </div>
          ) : (
            <ul className="divide-y divide-stone-200">
              {cart.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-3 py-4 text-sm">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-14 w-14 shrink-0 rounded-lg bg-stone-100 object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[10px] text-stone-400">
                      No img
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-stone-900">{item.name}</p>
                    {item.variantLabel && (
                      <p className="text-xs text-stone-500">{item.variantLabel}</p>
                    )}
                    <p className="mt-0.5 text-xs font-medium text-stone-600">${item.price} each</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center rounded-lg border border-stone-300 bg-white">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, -1)}
                        className="px-2.5 py-1 text-xs font-bold hover:bg-stone-100"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, 1)}
                        className="px-2.5 py-1 text-xs font-bold hover:bg-stone-100"
                      >
                        +
                      </button>
                    </div>
                    <span className="w-16 text-right font-bold text-stone-900">
                      ${(Number(item.price) * item.quantity).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {cart.length > 0 && (
          <div className="border-t border-stone-200 bg-white px-6 py-5 space-y-3">
            <div className="flex items-center justify-between text-base font-bold text-stone-900">
              <span>Subtotal</span>
              <span>${total.toFixed(2)}</span>
            </div>
            <button
              type="button"
              onClick={goToCheckout}
              className="w-full rounded-xl bg-amber-700 py-3 text-sm font-semibold tracking-wide text-white uppercase shadow-xs transition hover:bg-amber-800"
            >
              {loggedInUser ? "Proceed to Checkout" : "Login to Checkout"}
            </button>
          </div>
        )}

      </aside>
    </div>
  );
}
