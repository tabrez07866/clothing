"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { graphqlRequest } from "@/lib/graphql";

type Product = {
    id: string;
    name: string;
    price: string;
    size: string;
    stock: number;
    imageUrl: string;
    category?: { name: string } | null;
};

function ProductDetail() {
    const { id } = useParams<{ id: string }>();
    const [product, setProduct] = useState<Product | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function fetchProduct() {
            try {
                setLoading(true);
                setError("");
                const data = await graphqlRequest<{ product: Product }>(
                    `query ($id: ID!) { product(id: $id) { id name price size stock imageUrl category { name } } }`,
                    { id }
                );
                setProduct(data.product);
            } catch (err) {
                setError(err instanceof Error ? err.message : "Failed to load product");
            } finally {
                setLoading(false);
            }
        }
        fetchProduct();
    }, [id]);

    if (loading) return <p style={{ margin: 40, fontFamily: "sans-serif" }}>Loading product...</p>;
    if (error) return <p style={{ margin: 40, color: "red", fontFamily: "sans-serif" }}>Error: {error}</p>;
    if (!product) return <p style={{ margin: 40, fontFamily: "sans-serif" }}>Product not found.</p>;

    return (
        <main style={{ maxWidth: 600, margin: "40px auto", fontFamily: "sans-serif" }}>
            <Link href="/">← Back to Store</Link>
            {product.imageUrl && (
                <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="my-4 h-64 w-full rounded-xl object-cover"
                />
            )}
            <h1>{product.name}</h1>
            {product.category && <p>Category: {product.category.name}</p>}
            <p>Size: {product.size}</p>
            <p>Price: ${product.price}</p>
            <p>Available Stock: {product.stock}</p>
        </main>
    );
}

export default function ProductDetailPage() {
    return (
        <Suspense fallback={<p style={{ margin: 40, fontFamily: "sans-serif" }}>Loading product...</p>}>
            <ProductDetail />
        </Suspense>
    );
}