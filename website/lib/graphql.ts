const GRAPHQL_URL =
    process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";

export async function graphqlRequest<T>(
    query: string,
    variables: Record<string, unknown> = {}
): Promise<T> {
    const token =
        typeof window !== "undefined" ? localStorage.getItem("customer_token") : null;

    const res = await fetch(GRAPHQL_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query, variables }),
    });

    if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
    }

    const json = await res.json();
    if (json.errors?.length) {
        throw new Error(json.errors[0].message);
    }

    return json.data;
}