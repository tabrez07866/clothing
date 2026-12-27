"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MenuNode, Sidebar } from "@/components/Sidebar";

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menus, setMenus] = useState<MenuNode[]>([]);
  const [hasToken, setHasToken] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function loadMenus() {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      setHasToken(false);
      setMenus([]);
      setLoaded(true);
      return;
    }
    setHasToken(true);
    try {
      const res = await fetch(GRAPHQL_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: `{
            myMenus {
              id key label route icon
              children { id key label route }
            }
          }`,
        }),
      });
      const json = await res.json();
      if (json.errors?.length) {
        localStorage.removeItem("admin_token");
        setHasToken(false);
        setMenus([]);
        return;
      }
      setMenus(json.data?.myMenus || []);
    } catch {
      setMenus([]);
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    loadMenus();
    window.addEventListener("admin_auth_change", loadMenus);
    return () => window.removeEventListener("admin_auth_change", loadMenus);
  }, []);

  useEffect(() => {
    if (loaded && !hasToken && pathname !== "/") {
      router.replace("/");
    }
  }, [loaded, hasToken, pathname, router]);

  // Collect all routes this admin is allowed to visit
  const allowedRoutes = new Set<string>(["/"]);
  for (const m of menus) {
    if (m.route) allowedRoutes.add(m.route);
    for (const c of m.children) {
      if (c.route) allowedRoutes.add(c.route);
    }
  }

  const isUnauthenticatedSubpage = loaded && !hasToken && pathname !== "/";
  const isUnauthorized =
    loaded && hasToken && pathname !== "/" && !allowedRoutes.has(pathname);

  if (isUnauthenticatedSubpage) {
    return null;
  }

  return (
    <>
      {hasToken && <Sidebar menus={menus} />}
      <div className="flex-1 min-w-0">
        {isUnauthorized ? (
          <main className="mx-auto max-w-md p-12 text-center">
            <div className="rounded-xl border border-red-200 bg-white p-6 shadow-sm">
              <h1 className="text-lg font-bold text-red-600">Access Denied</h1>
              <p className="mt-2 text-sm text-zinc-600">
                You do not have permission to view <code>{pathname}</code>.
              </p>
              <Link
                href="/"
                className="mt-4 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
              >
                Back to Dashboard
              </Link>
            </div>
          </main>
        ) : (
          children
        )}
      </div>
    </>
  );
}
