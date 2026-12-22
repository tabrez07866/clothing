"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Heart, MapPin, Package, User } from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import { Loader } from "@/components/Loader";

type Profile = {
  fullName: string;
  phone: string;
  shippingAddress: string;
  city: string;
  pincode: string;
};

export default function AccountPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("customer_token");
    const savedUser = localStorage.getItem("customer_username") || "";
    if (!token) {
      router.push("/login?next=/account");
      return;
    }
    setUsername(savedUser);

    async function loadProfile() {
      try {
        setLoading(true);
        const data = await graphqlRequest<{ myProfile: Profile }>(`{
          myProfile { fullName phone shippingAddress city pincode }
        }`);
        if (data.myProfile) {
          setFullName(data.myProfile.fullName || savedUser);
          setPhone(data.myProfile.phone || "");
          setShippingAddress(data.myProfile.shippingAddress || "");
          setCity(data.myProfile.city || "");
          setPincode(data.myProfile.pincode || "");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load profile");
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      setSavedMsg("");
      await graphqlRequest(
        `mutation (
          $fullName: String,
          $phone: String,
          $shippingAddress: String,
          $city: String,
          $pincode: String
        ) {
          updateMyProfile(
            fullName: $fullName,
            phone: $phone,
            shippingAddress: $shippingAddress,
            city: $city,
            pincode: $pincode
          ) {
            profile { fullName phone shippingAddress city pincode }
          }
        }`,
        {
          fullName: fullName.trim(),
          phone: phone.trim(),
          shippingAddress: shippingAddress.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
        }
      );
      setSavedMsg("Saved! Your checkout details will be pre-filled automatically.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="w-full px-4 py-10 sm:px-8 lg:px-14">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-700 text-lg font-bold text-white">
              {(username || "U").charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900 sm:text-3xl">
                My Account
              </h1>
              <p className="text-sm text-stone-500">Signed in as {username}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/orders"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:border-stone-900"
            >
              <Package className="h-3.5 w-3.5" />
              My Orders
            </Link>
            <Link
              href="/wishlist"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:border-stone-900"
            >
              <Heart className="h-3.5 w-3.5" />
              Wishlist
            </Link>
          </div>
        </div>

        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-5 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-amber-700" />
            <div>
              <h2 className="text-lg font-semibold text-stone-900">
                Saved Shipping Address
              </h2>
              <p className="text-xs text-stone-500">
                Used to auto-fill your details at checkout.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader size="md" label="Loading profile..." />
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              {error && (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>
              )}
              {savedMsg && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone number"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm focus:border-stone-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Street Address
                </label>
                <textarea
                  rows={3}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="House / Flat No., Street, Landmark"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm focus:border-stone-900 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm focus:border-stone-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Pincode / ZIP
                  </label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="Pincode / ZIP"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm focus:border-stone-900 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Address"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
