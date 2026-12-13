"use client";
import { useEffect, useState } from "react";
import { adminGraphql } from "@/lib/graphql";

type MetaEntry = { id: string; key: string; value: string; isPrivate: boolean };
type KvPair = { k: string; v: string };

export default function ShopMetaPage() {
    const [items, setItems] = useState<MetaEntry[]>([]);
    const [keyInput, setKeyInput] = useState("");
    const [jsonInput, setJsonInput] = useState('{\n  "title": "Winter Sale"\n}');
    const [mode, setMode] = useState<"json" | "kv">("kv");
    const [kvPairs, setKvPairs] = useState<KvPair[]>([{ k: "title", v: "Winter Sale" }]);
    const [isPrivate, setIsPrivate] = useState(false);
    const [error, setError] = useState("");

    async function loadMeta() {
        try {
            const data = await adminGraphql<{ shopMeta: MetaEntry[] }>(`{
        shopMeta(includePrivate: true) { id key value isPrivate }
      }`);
            setItems(data.shopMeta || []);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load metadata");
        }
    }

    useEffect(() => {
        loadMeta();
    }, []);

    async function saveMeta(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        try {
            const parsed =
                mode === "kv"
                    ? Object.fromEntries(kvPairs.filter((p) => p.k.trim()).map((p) => [p.k.trim(), p.v]))
                    : JSON.parse(jsonInput);

            await adminGraphql(
                `mutation ($key: String!, $value: JSONString!, $isPrivate: Boolean) {
          setShopMeta(key: $key, value: $value, isPrivate: $isPrivate) { meta { id key } }
        }`,
                { key: keyInput.trim(), value: JSON.stringify(parsed), isPrivate }
            );
            setKeyInput("");
            setJsonInput('{\n  "title": ""\n}');
            setKvPairs([{ k: "", v: "" }]);
            loadMeta();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Invalid JSON or save failed");
        }
    }

    function editItem(item: MetaEntry) {
        setKeyInput(item.key);
        setIsPrivate(item.isPrivate);
        const pretty =
            typeof item.value === "string"
                ? JSON.stringify(JSON.parse(item.value), null, 2)
                : JSON.stringify(item.value, null, 2);
        setJsonInput(pretty);
        setMode("json");
    }

    async function deleteMeta(key: string) {
        await adminGraphql(`mutation ($key: String!) { deleteShopMeta(key: $key) { ok } }`, { key });
        loadMeta();
    }

    const publicItems = items.filter((i) => !i.isPrivate);
    const privateItems = items.filter((i) => i.isPrivate);

    return (
        <main className="mx-auto max-w-5xl p-8 text-zinc-900">
            <h1 className="mb-6 text-2xl font-bold">Shop Meta</h1>
            {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}

            <section className="mb-8 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-bold">Add / Update Field</h2>
                    <div className="flex gap-2 text-xs">
                        <button type="button" onClick={() => setMode("kv")} className={`rounded-lg px-3 py-1.5 font-medium ${mode === "kv" ? "bg-zinc-900 text-white" : "border border-zinc-300"}`}>Key-Value Builder</button>
                        <button type="button" onClick={() => setMode("json")} className={`rounded-lg px-3 py-1.5 font-medium ${mode === "json" ? "bg-zinc-900 text-white" : "border border-zinc-300"}`}>Raw JSON</button>
                    </div>
                </div>

                <form onSubmit={saveMeta} className="space-y-4">
                    <div className="flex flex-wrap items-center gap-4">
                        <input placeholder="Field Key (e.g. hero_banner)" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} required className="flex-1 min-w-[220px] rounded-lg border border-zinc-300 px-3 py-2 text-sm" />
                        <label className="flex items-center gap-2 text-sm font-medium">
                            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} className="h-4 w-4 accent-blue-600" />
                            Private Metadata
                        </label>
                    </div>

                    {mode === "kv" ? (
                        <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                            {kvPairs.map((pair, idx) => (
                                <div key={idx} className="flex gap-2">
                                    <input placeholder="Key" value={pair.k} onChange={(e) => { const next = [...kvPairs]; next[idx].k = e.target.value; setKvPairs(next); }} className="w-1/3 rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-sm" />
                                    <input placeholder="Value" value={pair.v} onChange={(e) => { const next = [...kvPairs]; next[idx].v = e.target.value; setKvPairs(next); }} className="flex-1 rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-sm" />
                                    <button type="button" onClick={() => setKvPairs(kvPairs.filter((_, i) => i !== idx))} className="rounded border border-zinc-300 bg-white px-2.5 text-xs text-red-600">Remove</button>
                                </div>
                            ))}
                            <button type="button" onClick={() => setKvPairs([...kvPairs, { k: "", v: "" }])} className="text-xs font-semibold text-blue-600">+ Add Key-Value Pair</button>
                        </div>
                    ) : (
                        <textarea rows={5} value={jsonInput} onChange={(e) => setJsonInput(e.target.value)} className="w-full rounded-lg border border-zinc-300 p-3 font-mono text-xs" />
                    )}

                    <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">Save Field</button>
                </form>
            </section>

            {[{ title: "Metadata (Public)", list: publicItems }, { title: "Private Metadata (Admin Only)", list: privateItems }].map((section) => (
                <section key={section.title} className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-lg font-bold">{section.title} ({section.list.length} Fields)</h2>
                    {section.list.length === 0 ? (
                        <p className="text-sm text-zinc-500">No fields yet.</p>
                    ) : (
                        <div className="divide-y divide-zinc-100">
                            {section.list.map((item) => (
                                <div key={item.id} className="flex flex-wrap items-start justify-between gap-4 py-3 text-sm">
                                    <div className="w-48 shrink-0 rounded border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs font-semibold">{item.key}</div>
                                    <pre className="flex-1 overflow-x-auto rounded border border-zinc-200 bg-zinc-50 p-2.5 font-mono text-xs">{typeof item.value === "string" ? item.value : JSON.stringify(item.value, null, 2)}</pre>
                                    <div className="flex gap-2">
                                        <button onClick={() => editItem(item)} className="rounded border border-zinc-300 px-2.5 py-1 text-xs font-medium">Edit</button>
                                        <button onClick={() => deleteMeta(item.key)} className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white">Delete</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            ))}
        </main>
    );
}