"use client";
import { useEffect, useState } from "react";

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";
const UPLOAD_URL = GRAPHQL_URL.replace(/\/graphql\/?$/, "/upload/");

type Category = { id: string, name: string }
type Product = { id: string; name: string; price: string; size: string; stock: number; category?: { name: string } | null; };
type Order = { id: string; customerName: string; status: string; product: { name: string; price: string } };

export default function DashboardPage() {
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [size, setSize] = useState("M");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [revenue, setRevenue] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryName, setCategoryName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<"store" | "media">("store");
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("admin_token");
    if (saved) setToken(saved);
    const savedImages = localStorage.getItem("uploaded_images");
    if (savedImages) setUploadedImages(JSON.parse(savedImages));
  }, []);

  async function graphqlFetch(query: string, variables: Record<string, unknown> = {}, authToken = token) {
    const res = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
    });
    return res.json();
  }

  async function loadData(authToken = token) {
    if (!authToken) return;
    const json = await graphqlFetch(
      `{
        categories{id name}
        products { id name price size stock category { name } }
        orders { id customerName status product { name price } }
        stats {totalProducts totalOrders totalRevenue}
      }`,
      {},
      authToken
    );
    if (json.errors) {
      logout();
      return;
    }
    setCategories(json.data?.categories || []);
    setProducts(json.data?.products || []);
    setOrders(json.data?.orders || []);
    setRevenue(json.data?.stats?.totalRevenue || 0)
  }

  useEffect(() => {
    if (token) loadData(token);
  }, [token]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const json = await graphqlFetch(
      `mutation ($username: String!, $password: String!) {
        login(username: $username, password: $password) { token username }
      }`,
      { username, password },
      null
    );
    const newToken = json.data?.login?.token;
    if (newToken) {
      localStorage.setItem("admin_token", newToken);
      setToken(newToken);
    } else {
      setAuthError(json.errors?.[0]?.message || "Login failed");
    }
  }

  function logout() {
    localStorage.removeItem("admin_token");
    setToken(null);
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    await graphqlFetch(
      `mutation ($name:String!){
         createCategory(name:$name){
           category{id name}
         }
      }`,
      {
        name: categoryName
      }
    );
    setCategoryName("")
    loadData();
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    try {
      setUploading(true);
      setUploadError("");
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(UPLOAD_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (data.url) {
        setImageUrl(data.url);
        setUploadedImages((prev) => {
          const updated = [data.url, ...prev];
          localStorage.setItem("uploaded_images", JSON.stringify(updated));
          return updated;
        });
      } else {
        setUploadError(data.error || "Upload failed");
      }
    } catch {
      setUploadError("Could not reach upload server");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function copyImageUrl(url: string) {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  }

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    await graphqlFetch(
      `mutation ($name: String!, $price: Float!, $size: String, $categoryId: ID, $imageUrl: String) {
        createProduct(name: $name, price: $price, size: $size, categoryId: $categoryId, imageUrl: $imageUrl) { product { id } }
      }`,
      { name, price: parseFloat(price), size, categoryId: categoryId || null, imageUrl }
    );
    setName("");
    setPrice("");
    setCategoryId("");
    setImageUrl("");
    loadData();
  }

  async function deleteProduct(id: string) {
    await graphqlFetch(`mutation ($id: ID!) { deleteProduct(id: $id) { ok } }`, { id });
    loadData();
  }

  async function updateStatus(orderId: string, status: string) {
    await graphqlFetch(
      `mutation ($orderId: ID!, $status: String!) {
        updateOrderStatus(orderId: $orderId, status: $status) { order { id status } }
      }`,
      { orderId, status }
    );
    loadData();
  }

  async function cancelOrder(orderId: string) {
    await graphqlFetch(
      `mutation ($orderId: ID!) {
        cancelOrder(orderId: $orderId) { order { id status } }
      }`,
      { orderId }
    );
    loadData();
  }

  async function restockProduct(p: Product) {
    await graphqlFetch(
      `mutation ($id: ID!, $stock: Int!) {
        updateProduct(id: $id, stock: $stock) {
          product { id stock }
        }
      }`,
      { id: p.id, stock: p.stock + 5 }
    );
    loadData();
  }

  async function savePrice(id: string) {
    const parsed = parseFloat(editPrice);
    if (isNaN(parsed)) return;
    await graphqlFetch(
      `mutation ($id: ID!, $price: Float!) {
        updateProduct(id: $id, price: $price) {
          product { id price }
        }
      }`,
      { id, price: parsed }
    );
    setEditingId(null);
    loadData();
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

  const pendingCount = orders.filter((o) => o.status === "Pending").length;

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-6">
            <h1 className="text-xl font-bold">Admin Dashboard</h1>
            <nav className="flex gap-2">
              <button
                onClick={() => setActiveTab("store")}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  activeTab === "store"
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                Store Management
              </button>
              <button
                onClick={() => setActiveTab("media")}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  activeTab === "media"
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                Media Library
              </button>
            </nav>
          </div>
          <button
            onClick={logout}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
          >
            Logout
          </button>
        </div>
      </header>

      {activeTab === "media" ? (
        <main className="mx-auto max-w-5xl px-6 py-8">
          <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="mb-2 text-lg font-bold">Upload Image to Cloudinary</h2>
            <p className="mb-4 text-sm text-zinc-500">
              Upload a product photo to generate a permanent URL you can copy and paste anywhere.
            </p>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-8 text-center transition hover:border-blue-500 hover:bg-blue-50/40">
              <span className="text-sm font-semibold text-zinc-700">
                {uploading ? "Uploading to Cloudinary..." : "Click to select an image file"}
              </span>
              <span className="mt-1 text-xs text-zinc-500">PNG, JPG, WEBP</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
            {uploadError && <p className="mt-3 text-sm text-red-600">{uploadError}</p>}
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold">Uploaded Images ({uploadedImages.length})</h2>
            {uploadedImages.length === 0 ? (
              <p className="text-sm text-zinc-500">No images uploaded yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {uploadedImages.map((url) => (
                  <div key={url} className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                    <img src={url} alt="Uploaded" className="mb-3 h-40 w-full rounded-lg object-cover bg-white" />
                    <input
                      readOnly
                      value={url}
                      onClick={(e) => e.currentTarget.select()}
                      className="mb-2 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-600"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => copyImageUrl(url)}
                        className="flex-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
                      >
                        {copiedUrl === url ? "Copied!" : "Copy URL"}
                      </button>
                      <button
                        onClick={() => {
                          setImageUrl(url);
                          setActiveTab("store");
                        }}
                        className="flex-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        Use in Product
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      ) : (
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-zinc-500">Total Products</p>
            <p className="mt-1 text-2xl font-bold">{products.length}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-zinc-500">Total Orders</p>
            <p className="mt-1 text-2xl font-bold">{orders.length}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-zinc-500">Pending Orders</p>
            <p className="mt-1 text-2xl font-bold text-amber-600">{pendingCount}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-zinc-500">Total Revenue</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">${revenue.toFixed(2)}</p>
          </div>
        </div>

        <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">Add Category</h2>
          <form onSubmit={addCategory} className="flex gap-3">
            <input
              placeholder="Category name (e.g. Shirts)"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              required
              className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
            >
              Add Category
            </button>
          </form>
        </section>

        <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">Add New Product</h2>
          <form onSubmit={addProduct} className="flex flex-wrap gap-3">
            <input
              placeholder="Product name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="flex-1 min-w-[180px] rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <input
              placeholder="Price ($)"
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
              className="w-28 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <input
              placeholder="Image URL (optional)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="flex-1 min-w-[200px] rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <label className="cursor-pointer rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
              {uploading ? "Uploading..." : "Upload Image"}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            >
              <option value="S">S</option>
              <option value="M">M</option>
              <option value="L">L</option>
              <option value="XL">XL</option>
            </select>

            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            >
              <option value="">No Category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Add Product
            </button>
          </form>
        </section>

        <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">Products</h2>
          <ul className="divide-y divide-zinc-100">
            {products.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <span className="font-semibold">{p.name}</span>
                  {p.category && (
                    <span className="ml-2 rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                      {p.category.name}
                    </span>
                  )}
                  <span className="ml-2 rounded bg-zinc-100 px-2 py-0.5 text-xs">{p.size}</span>
                  <span className="ml-3 text-zinc-600">
                    ${p.price} · Stock: <strong>{p.stock}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {editingId === p.id ? (
                    <>
                      <input
                        type="number"
                        step="0.01"
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        className="w-24 rounded border border-zinc-300 px-2 py-1 text-sm"
                      />
                      <button
                        onClick={() => savePrice(p.id)}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="rounded border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingId(p.id);
                        setEditPrice(p.price);
                      }}
                      className="rounded border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100"
                    >
                      Edit Price
                    </button>
                  )}

                  <button
                    onClick={() => restockProduct(p)}
                    className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    +5 Stock
                  </button>
                  <button
                    onClick={() => deleteProduct(p.id)}
                    className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">Orders</h2>
          {orders.length === 0 ? (
            <p className="text-sm text-zinc-500">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <span className="font-semibold">{o.customerName}</span> ordered{" "}
                    <span className="font-medium">{o.product.name}</span> (${o.product.price})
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
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${o.status === "Delivered"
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
      )}
    </div>
  );
}
