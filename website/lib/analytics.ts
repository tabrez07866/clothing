declare global {
    interface Window {
        dataLayer?: Record<string, unknown>[];
    }
}

export function trackEvent(
    event: "view_item" | "add_to_cart" | "add_to_wishlist" | "begin_checkout" | "purchase",
    ecommerce: Record<string, unknown>
) {
    if (typeof window === "undefined") return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null }); // Clear previous ecommerce object
    window.dataLayer.push({ event, ecommerce });
}