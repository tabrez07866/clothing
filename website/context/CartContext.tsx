"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { graphqlRequest } from "@/lib/graphql";

export type CartItem = {
  key: string;
  productId: string;
  name: string;
  price: string;
  stock: number;
  imageUrl?: string;
  variantLabel?: string;
  quantity: number;
};

type ServerCartItem = {
  variantLabel?: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    price: string;
    stock: number;
    imageUrl?: string | null;
  };
};

type CartContextType = {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  updateCartQty: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  totalItems: number;
  total: number;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
};

const STORAGE_KEY = "hautecloth_cart";
const CartContext = createContext<CartContextType | null>(null);

function mapServerCart(serverItems: ServerCartItem[]): CartItem[] {
  return serverItems.map((si) => ({
    key: si.variantLabel ? `${si.product.id}-${si.variantLabel}` : si.product.id,
    productId: si.product.id,
    name: si.product.name,
    price: si.product.price,
    stock: si.product.stock,
    imageUrl: si.product.imageUrl || undefined,
    variantLabel: si.variantLabel || undefined,
    quantity: si.quantity,
  }));
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cartRef = useRef<CartItem[]>([]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const syncWithBackend = useCallback(async (guestItems?: CartItem[]) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("customer_token") : null;
    if (!token) return;

    const itemsToMerge = guestItems ?? cartRef.current;
    try {
      if (itemsToMerge.length > 0) {
        const res = await graphqlRequest<{
          mergeCart: { cart: { items: ServerCartItem[] } };
        }>(
          `mutation ($items: [CartMergeInput]!) {
            mergeCart(items: $items) {
              cart { items { variantLabel quantity product { id name price stock imageUrl } } }
            }
          }`,
          {
            items: itemsToMerge.map((c) => ({
              productId: c.productId,
              variantLabel: c.variantLabel || "",
              quantity: c.quantity,
            })),
          }
        );
        if (res.mergeCart?.cart?.items) {
          setCart(mapServerCart(res.mergeCart.cart.items));
        }
      } else {
        const res = await graphqlRequest<{
          myCart: { items: ServerCartItem[] } | null;
        }>(`{
          myCart { items { variantLabel quantity product { id name price stock imageUrl } } }
        }`);
        if (res.myCart?.items) {
          setCart(mapServerCart(res.myCart.items));
        }
      }
    } catch {
      // Keep local cart if offline or token expired
    }
  }, []);

  useEffect(() => {
    let initial: CartItem[] = [];
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        initial = JSON.parse(saved);
        if (Array.isArray(initial)) setCart(initial);
      } catch {
        initial = [];
        setCart([]);
      }
    }
    setHydrated(true);
    syncWithBackend(initial);

    const handleAuthOrStorage = () => {
      const token = localStorage.getItem("customer_token");
      if (token) syncWithBackend();
    };
    window.addEventListener("wishlist_changed", handleAuthOrStorage);
    window.addEventListener("storage", handleAuthOrStorage);
    return () => {
      window.removeEventListener("wishlist_changed", handleAuthOrStorage);
      window.removeEventListener("storage", handleAuthOrStorage);
    };
  }, [syncWithBackend]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart, hydrated]);

  function addToCart(item: Omit<CartItem, "quantity">, qty = 1) {
    setCart((prev) => {
      const existing = prev.find((c) => c.key === item.key);
      if (existing) {
        return prev.map((c) =>
          c.key === item.key
            ? { ...c, quantity: Math.min(c.quantity + qty, item.stock) }
            : c
        );
      }
      return [...prev, { ...item, quantity: Math.min(qty, item.stock) }];
    });

    if (typeof window !== "undefined" && localStorage.getItem("customer_token")) {
      graphqlRequest(
        `mutation ($productId: ID!, $variantLabel: String, $quantity: Int) {
          addToCart(productId: $productId, variantLabel: $variantLabel, quantity: $quantity) {
            cart { id }
          }
        }`,
        {
          productId: item.productId,
          variantLabel: item.variantLabel || "",
          quantity: qty,
        }
      ).catch(() => {});
    }
  }

  function updateCartQty(key: string, delta: number) {
    const target = cartRef.current.find((c) => c.key === key);
    const nextQty = target ? Math.min(target.quantity + delta, target.stock) : 0;

    setCart((prev) =>
      prev
        .map((c) =>
          c.key === key
            ? { ...c, quantity: Math.min(c.quantity + delta, c.stock) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );

    if (
      target &&
      typeof window !== "undefined" &&
      localStorage.getItem("customer_token")
    ) {
      graphqlRequest(
        `mutation ($productId: ID!, $variantLabel: String, $quantity: Int!) {
          updateCartItem(productId: $productId, variantLabel: $variantLabel, quantity: $quantity) {
            cart { id }
          }
        }`,
        {
          productId: target.productId,
          variantLabel: target.variantLabel || "",
          quantity: Math.max(0, nextQty),
        }
      ).catch(() => {});
    }
  }

  function removeFromCart(key: string) {
    const target = cartRef.current.find((c) => c.key === key);
    setCart((prev) => prev.filter((c) => c.key !== key));

    if (
      target &&
      typeof window !== "undefined" &&
      localStorage.getItem("customer_token")
    ) {
      graphqlRequest(
        `mutation ($productId: ID!, $variantLabel: String, $quantity: Int!) {
          updateCartItem(productId: $productId, variantLabel: $variantLabel, quantity: $quantity) {
            cart { id }
          }
        }`,
        {
          productId: target.productId,
          variantLabel: target.variantLabel || "",
          quantity: 0,
        }
      ).catch(() => {});
    }
  }

  function clearCart() {
    setCart([]);
  }

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        totalItems,
        total,
        isCartOpen,
        openCart: () => setIsCartOpen(true),
        closeCart: () => setIsCartOpen(false),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
