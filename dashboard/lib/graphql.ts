export const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";

export const UPLOAD_URL = GRAPHQL_URL.replace(/\/graphql\/?$/, "/upload/");

export async function adminGraphql<T>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;

  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json();
  if (json.errors?.length) {
    const msg = String(json.errors[0].message || "Request failed");
    if (
      typeof window !== "undefined" &&
      /authentication required|invalid or expired|session expired|signature/i.test(msg)
    ) {
      localStorage.removeItem("admin_token");
      window.dispatchEvent(new Event("admin_auth_change"));
    }
    throw new Error(msg);
  }
  return json.data;
}
