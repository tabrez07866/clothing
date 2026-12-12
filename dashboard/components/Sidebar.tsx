"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutGrid, Package, ShoppingBag, Image, Shield, ChevronDown } from "lucide-react";

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";

export type MenuNode = {
  id: string;
  key: string;
  label: string;
  route: string;
  icon: string;
  children: { id: string; key: string; label: string; route: string }[];
};

const ICONS: Record<string, React.ReactNode> = {
  grid: <LayoutGrid className="h-4 w-4" />,
  box: <Package className="h-4 w-4" />,
  cart: <ShoppingBag className="h-4 w-4" />,
  image: <Image className="h-4 w-4" />,
  shield: <Shield className="h-4 w-4" />,
};

export function Sidebar() {
  const pathname = usePathname();
  const [menus, setMenus] = useState<MenuNode[]>([]);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);

  async function loadMenus() {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      setHasToken(false);
      setMenus([]);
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
              id
              key
              label
              route
              icon
              children {
                id
                key
                label
                route
              }
            }
          }`,
        }),
      });
      const json = await res.json();
      setMenus(json.data?.myMenus || []);
    } catch {
      setMenus([]);
    }
  }

  useEffect(() => {
    loadMenus();
    window.addEventListener("admin_auth_change", loadMenus);
    return () => window.removeEventListener("admin_auth_change", loadMenus);
  }, []);

  if (!hasToken) return null;

  return (
    <aside className="min-h-screen w-60 shrink-0 border-r border-zinc-200 bg-white p-4">
      <div className="mb-6 flex items-center gap-2.5 px-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
          C
        </span>
        <span className="text-base font-bold tracking-tight text-zinc-900">Cloths Admin</span>
      </div>

      <nav className="flex flex-col gap-1">
        {menus.length === 0 ? (
          <p className="px-3 text-xs text-zinc-400">
            No menus yet. Add items in Django Admin → Dashboard menus.
          </p>
        ) : (
          menus.map((menu) => {
            const hasChildren = menu.children.length > 0;
            const isChildActive = menu.children.some((c) => pathname === c.route);
            const isOpen = openKey === menu.key || isChildActive;
            const isActive = pathname === menu.route || isChildActive;

            return (
              <div key={menu.id}>
                {hasChildren ? (
                  <button
                    onClick={() => setOpenKey(isOpen ? null : menu.key)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive ? "text-blue-600" : "text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {ICONS[menu.icon] || ICONS.grid}
                      {menu.label}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                ) : (
                  <Link
                    href={menu.route || "/"}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? "bg-blue-50 text-blue-600"
                        : "text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    {ICONS[menu.icon] || ICONS.grid}
                    {menu.label}
                  </Link>
                )}

                {hasChildren && isOpen && (
                  <div className="ml-5 mt-1 flex flex-col gap-1 border-l border-zinc-200 pl-3">
                    {menu.children.map((child) => {
                      const childActive = pathname === child.route;
                      return (
                        <Link
                          key={child.id}
                          href={child.route || "/"}
                          className={`rounded-lg px-3 py-2 text-sm transition ${
                            childActive
                              ? "bg-blue-50 font-medium text-blue-600"
                              : "text-zinc-600 hover:bg-zinc-50"
                          }`}
                        >
                          {child.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>
    </aside>
  );
}
