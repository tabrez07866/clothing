"use client";
import { useEffect, useState } from "react";

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";

type StaffUser = { id: string; username: string };
type AdminMenu = { id: string; key: string; label: string; allowedUsers: StaffUser[] };

export default function AccessPage() {
  const [menus, setMenus] = useState<AdminMenu[]>([]);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [error, setError] = useState("");

  async function loadAccess() {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    const res = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        query: `{
          allMenus { id key label allowedUsers { id username } }
          staffUsers { id username }
        }`,
      }),
    });
    const json = await res.json();
    if (json.errors) {
      setError(json.errors[0].message);
      return;
    }
    setMenus(json.data?.allMenus || []);
    setUsers(json.data?.staffUsers || []);
  }

  useEffect(() => {
    loadAccess();
  }, []);

  async function toggleAccess(menuId: string, userId: string) {
    const token = localStorage.getItem("admin_token");
    await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        query: `mutation ($menuId: ID!, $userId: ID!) { toggleMenuAccess(menuId: $menuId, userId: $userId) { ok } }`,
        variables: { menuId, userId },
      }),
    });
    loadAccess();
  }

  return (
    <main className="mx-auto max-w-4xl p-8 text-zinc-900">
      <h1 className="mb-2 text-2xl font-bold">Admin Menu Permissions</h1>
      <p className="mb-6 text-sm text-zinc-500">
        Control which sidebar items each staff admin can see.
      </p>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>
      )}

      {users.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500">
          No non-superuser staff admins found. Create one in Django Admin (
          <code>http://localhost:8000/admin/</code>) with <strong>Staff status</strong> checked.
        </div>
      ) : (
        <table className="w-full overflow-hidden rounded-xl border border-zinc-200 bg-white text-left text-sm shadow-sm">
          <thead className="border-b bg-zinc-50">
            <tr>
              <th className="p-3 font-semibold">Menu</th>
              {users.map((u) => (
                <th key={u.id} className="p-3 font-semibold">{u.username}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {menus.map((m) => (
              <tr key={m.id} className="border-b last:border-0">
                <td className="p-3 font-medium">{m.label}</td>
                {users.map((u) => {
                  const hasAccess = m.allowedUsers.some((au) => au.id === u.id);
                  return (
                    <td key={u.id} className="p-3">
                      <input
                        type="checkbox"
                        checked={hasAccess}
                        onChange={() => toggleAccess(m.id, u.id)}
                        className="h-4 w-4 cursor-pointer accent-blue-600"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
