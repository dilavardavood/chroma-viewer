import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Database,
  Plus,
  RefreshCw,
  Trash2,
  LogOut,
  Search,
  FileText,
  Loader2,
  Hash,
  X,
  Server,
} from "lucide-react";
import { useConnection } from "@/store/connection";
import {
  listCollections,
  countDocuments,
  getDocuments,
  createCollection,
  deleteCollection,
  addDocuments,
  deleteDocuments,
  type ChromaCollection,
  type GetResult,
} from "@/lib/chroma";

function uuid(): string {
  return crypto.randomUUID();
}

export function Workspace() {
  const { host, authToken, version, apiVersion, disconnect } = useConnection();
  const conn = { host, authToken: authToken || undefined };
  const apiV = apiVersion ?? "v2";

  const [collections, setCollections] = useState<ChromaCollection[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loadingCols, setLoadingCols] = useState(true);
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const refresh = useCallback(async () => {
    setLoadingCols(true);
    const res = await listCollections(conn, apiV);
    if (!res.ok) {
      toast.error(`list failed: ${res.error ?? res.status}`);
      setLoadingCols(false);
      return;
    }
    const cols = res.data ?? [];
    setCollections(cols);
    setLoadingCols(false);
    // counts in parallel
    const entries = await Promise.all(
      cols.map(async (c) => {
        const cnt = await countDocuments(conn, apiV, c.id);
        return [c.id, typeof cnt.data === "number" ? cnt.data : 0] as const;
      }),
    );
    setCounts(Object.fromEntries(entries));
    if (!selectedId && cols.length) setSelectedId(cols[0].id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, authToken, apiV]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const selected = collections.find((c) => c.id === selectedId) ?? null;
  const totalDocs = Object.values(counts).reduce((a, b) => a + b, 0);
  const filtered = collections.filter((c) =>
    c.name.toLowerCase().includes(filter.toLowerCase()),
  );

  async function onCreate(name: string) {
    const res = await createCollection(conn, apiV, name);
    if (!res.ok) {
      toast.error(`create failed: ${res.error ?? JSON.stringify(res.data)}`);
      return;
    }
    toast.success(`created ${name}`);
    setShowCreate(false);
    await refresh();
  }

  async function onDeleteCollection(c: ChromaCollection) {
    if (!confirm(`delete collection "${c.name}"? this cannot be undone.`)) return;
    const res = await deleteCollection(conn, apiV, c.name);
    if (!res.ok) {
      toast.error(`delete failed: ${res.error ?? res.status}`);
      return;
    }
    toast.success(`deleted ${c.name}`);
    if (selectedId === c.id) setSelectedId(null);
    await refresh();
  }

  return (
    <div className="relative z-10 flex h-screen flex-col">
      {/* top bar */}
      <header className="flex items-center justify-between border-b border-border bg-surface/80 px-5 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <Database className="h-5 w-5 text-primary" />
          <div className="font-bold tracking-tight glow">chroma_gui</div>
          <div className="ml-3 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-block h-2 w-2 rounded-full bg-primary pulse-dot" />
            <span className="truncate max-w-[280px]">{host}</span>
            <span className="opacity-50">·</span>
            <span>chroma {version ?? "?"}</span>
            <span className="opacity-50">·</span>
            <span className="uppercase">{apiV}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={refresh}
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:border-primary/60 hover:text-primary"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            refresh
          </button>
          <button
            onClick={() => {
              disconnect();
              toast("disconnected");
            }}
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:border-destructive/60 hover:text-destructive"
          >
            <LogOut className="h-3.5 w-3.5" />
            disconnect
          </button>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-[280px_1fr] overflow-hidden">
        {/* sidebar */}
        <aside className="flex flex-col overflow-hidden border-r border-border bg-surface/40">
          <div className="flex items-center justify-between gap-2 border-b border-border p-3">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              collections ({collections.length})
            </div>
            <button
              onClick={() => setShowCreate(true)}
              title="new collection"
              className="rounded-md border border-border p-1 text-primary hover:border-primary/60 hover:bg-primary/10"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="filter..."
                className="w-full rounded-md border border-border bg-input/30 py-1.5 pl-7 pr-2 text-xs"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {loadingCols ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                {collections.length === 0
                  ? "no collections yet. hit + to create one."
                  : "no matches."}
              </div>
            ) : (
              <ul className="p-2">
                {filtered.map((c) => {
                  const active = c.id === selectedId;
                  return (
                    <li key={c.id}>
                      <button
                        onClick={() => setSelectedId(c.id)}
                        className={`group flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                          active
                            ? "border border-primary/60 bg-primary/10 text-primary glow"
                            : "border border-transparent hover:border-border hover:bg-surface"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Hash className="h-3 w-3 shrink-0 opacity-60" />
                          <span className="truncate">{c.name}</span>
                        </span>
                        <span className="rounded border border-border/60 bg-background/40 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {counts[c.id] ?? "—"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* main */}
        <main className="flex flex-col overflow-hidden">
          {selected ? (
            <CollectionDetail
              key={selected.id}
              collection={selected}
              count={counts[selected.id] ?? 0}
              apiV={apiV}
              conn={conn}
              onDelete={() => onDeleteCollection(selected)}
              refreshList={refresh}
            />
          ) : (
            <Dashboard
              total={collections.length}
              totalDocs={totalDocs}
              version={version}
              apiV={apiV}
              host={host}
              onNew={() => setShowCreate(true)}
            />
          )}
        </main>
      </div>

      {showCreate && (
        <CreateCollectionDialog onCancel={() => setShowCreate(false)} onCreate={onCreate} />
      )}
    </div>
  );
}

function Dashboard(props: {
  total: number;
  totalDocs: number;
  version: string | null;
  apiV: "v1" | "v2";
  host: string;
  onNew: () => void;
}) {
  return (
    <div className="overflow-y-auto p-8">
      <div className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">
        {`> dashboard`}
      </div>
      <h2 className="mb-6 text-3xl font-bold glow">overview</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Stat label="collections" value={props.total} icon={<Database className="h-4 w-4" />} />
        <Stat label="documents" value={props.totalDocs} icon={<FileText className="h-4 w-4" />} />
        <Stat
          label="server"
          value={`v${props.version ?? "?"}`}
          sub={props.apiV.toUpperCase()}
          icon={<Server className="h-4 w-4" />}
        />
      </div>
      <div className="mt-8 rounded-md border border-border bg-card p-5">
        <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
          quick actions
        </div>
        <button
          onClick={props.onNew}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:bg-secondary"
        >
          <Plus className="h-4 w-4" /> new collection
        </button>
      </div>
      <div className="mt-8 rounded-md border border-border bg-card p-5 font-mono text-xs text-muted-foreground">
        <div>$ chroma_gui --host {props.host}</div>
        <div className="text-primary">{`> ready. select a collection from the sidebar.`}</div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: number | string;
  sub?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-card p-5 transition-colors hover:border-primary/60">
      <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        {icon} {label}
      </div>
      <div className="text-3xl font-bold text-primary glow">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function CollectionDetail({
  collection,
  count,
  apiV,
  conn,
  onDelete,
  refreshList,
}: {
  collection: ChromaCollection;
  count: number;
  apiV: "v1" | "v2";
  conn: { host: string; authToken?: string };
  onDelete: () => void;
  refreshList: () => Promise<void>;
}) {
  const [docs, setDocs] = useState<GetResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const limit = 25;

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getDocuments(conn, apiV, collection.id, { limit, offset: page * limit });
    if (!res.ok) {
      toast.error(`fetch docs failed: ${res.error ?? res.status}`);
      setLoading(false);
      return;
    }
    setDocs(res.data);
    setLoading(false);
    setSelected(new Set());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection.id, apiV, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function bulkDelete() {
    if (selected.size === 0) return;
    if (!confirm(`delete ${selected.size} document(s)?`)) return;
    const res = await deleteDocuments(conn, apiV, collection.id, [...selected]);
    if (!res.ok) {
      toast.error(`delete failed: ${res.error ?? res.status}`);
      return;
    }
    toast.success(`deleted ${selected.size}`);
    await load();
    await refreshList();
  }

  async function handleAdd(payload: { ids: string[]; documents: string[]; metadatas?: (Record<string, unknown> | null)[] }) {
    const res = await addDocuments(conn, apiV, collection.id, payload);
    if (!res.ok) {
      toast.error(`add failed: ${res.error ?? JSON.stringify(res.data)}`);
      return;
    }
    toast.success(`upserted ${payload.ids.length}`);
    setShowAdd(false);
    await load();
    await refreshList();
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* header */}
      <div className="flex items-start justify-between border-b border-border bg-surface/40 px-6 py-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            collection
          </div>
          <h2 className="text-2xl font-bold text-primary glow">{collection.name}</h2>
          <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground">
            <span>id: <span className="font-mono">{collection.id}</span></span>
            <span>·</span>
            <span>{count} docs</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-secondary"
          >
            <Plus className="h-3.5 w-3.5" /> add document
          </button>
          <button
            onClick={onDelete}
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:border-destructive/60 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" /> delete collection
          </button>
        </div>
      </div>

      {/* docs table */}
      <div className="flex items-center justify-between border-b border-border px-6 py-2.5 text-xs">
        <div className="flex items-center gap-3 text-muted-foreground">
          <span>{`> documents`}</span>
          {selected.size > 0 && (
            <button
              onClick={bulkDelete}
              className="flex items-center gap-1 rounded border border-destructive/40 px-2 py-0.5 text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-3 w-3" /> delete {selected.size}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded border border-border px-2 py-0.5 hover:border-primary/60 hover:text-primary disabled:opacity-30"
          >
            prev
          </button>
          <span>page {page + 1}</span>
          <button
            disabled={(docs?.ids.length ?? 0) < limit}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-border px-2 py-0.5 hover:border-primary/60 hover:text-primary disabled:opacity-30"
          >
            next
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : !docs || docs.ids.length === 0 ? (
          <div className="px-6 py-20 text-center text-sm text-muted-foreground">
            {`> no documents. click "add document" to upsert one.`}
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface text-muted-foreground">
              <tr className="border-b border-border">
                <th className="w-8 px-3 py-2 text-left">
                  <input
                    type="checkbox"
                    checked={selected.size === docs.ids.length}
                    onChange={(e) =>
                      setSelected(e.target.checked ? new Set(docs.ids) : new Set())
                    }
                  />
                </th>
                <th className="px-3 py-2 text-left font-medium uppercase tracking-wider">id</th>
                <th className="px-3 py-2 text-left font-medium uppercase tracking-wider">document</th>
                <th className="px-3 py-2 text-left font-medium uppercase tracking-wider">metadata</th>
                <th className="w-10 px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {docs.ids.map((id, i) => {
                const doc = docs.documents[i];
                const meta = docs.metadatas[i];
                const isSel = selected.has(id);
                return (
                  <tr
                    key={id}
                    className={`border-b border-border/40 transition-colors hover:bg-surface/60 ${
                      isSel ? "bg-primary/5" : ""
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(id);
                          else next.delete(id);
                          setSelected(next);
                        }}
                      />
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-2.5 font-mono text-primary/80">
                      {id}
                    </td>
                    <td className="max-w-[480px] px-3 py-2.5">
                      <div className="line-clamp-2 text-foreground/90">{doc ?? "—"}</div>
                    </td>
                    <td className="max-w-[240px] px-3 py-2.5">
                      {meta && Object.keys(meta).length > 0 ? (
                        <code className="line-clamp-1 rounded border border-border/40 bg-background/40 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {JSON.stringify(meta)}
                        </code>
                      ) : (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        onClick={async () => {
                          if (!confirm(`delete ${id}?`)) return;
                          const r = await deleteDocuments(conn, apiV, collection.id, [id]);
                          if (!r.ok) toast.error(`delete failed: ${r.error ?? r.status}`);
                          else {
                            toast.success("deleted");
                            await load();
                            await refreshList();
                          }
                        }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {showAdd && (
        <AddDocumentDialog onCancel={() => setShowAdd(false)} onSubmit={handleAdd} />
      )}
    </div>
  );
}

function CreateCollectionDialog({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState("");
  return (
    <Modal title="new collection" onClose={onCancel}>
      <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">
        name
      </label>
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="my_collection"
        className="w-full rounded-md border border-border bg-input/40 px-3 py-2 text-sm"
        onKeyDown={(e) => e.key === "Enter" && name && onCreate(name)}
      />
      <p className="mt-2 text-[11px] text-muted-foreground">
        lowercase, 3–63 chars, no spaces. uses default embedding function.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          onClick={onCancel}
          className="rounded-md border border-border px-3 py-1.5 text-xs hover:border-muted-foreground"
        >
          cancel
        </button>
        <button
          disabled={!name}
          onClick={() => onCreate(name)}
          className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-secondary disabled:opacity-50"
        >
          create
        </button>
      </div>
    </Modal>
  );
}

function AddDocumentDialog({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (p: { ids: string[]; documents: string[]; metadatas?: (Record<string, unknown> | null)[] }) => void;
}) {
  const [id, setId] = useState(uuid());
  const [text, setText] = useState("");
  const [metaStr, setMetaStr] = useState("{}");
  const [err, setErr] = useState<string | null>(null);

  function submit() {
    if (!text.trim()) {
      setErr("document text required");
      return;
    }
    let meta: Record<string, unknown> | null = null;
    try {
      const parsed = metaStr.trim() ? JSON.parse(metaStr) : {};
      if (typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("must be object");
      meta = parsed;
    } catch (e) {
      setErr(`metadata: ${e instanceof Error ? e.message : "invalid json"}`);
      return;
    }
    onSubmit({
      ids: [id],
      documents: [text],
      metadatas: meta && Object.keys(meta).length > 0 ? [meta] : undefined,
    });
  }

  return (
    <Modal title="add document" onClose={onCancel}>
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">
            id
          </label>
          <div className="flex gap-2">
            <input
              value={id}
              onChange={(e) => setId(e.target.value)}
              className="flex-1 rounded-md border border-border bg-input/40 px-3 py-1.5 text-xs font-mono"
            />
            <button
              onClick={() => setId(uuid())}
              className="rounded-md border border-border px-2 text-[10px] hover:border-primary/60 hover:text-primary"
            >
              uuid
            </button>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">
            document
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            className="w-full rounded-md border border-border bg-input/40 px-3 py-2 text-sm"
            placeholder="enter document text..."
          />
        </div>
        <div>
          <label className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">
            metadata (json)
          </label>
          <textarea
            value={metaStr}
            onChange={(e) => setMetaStr(e.target.value)}
            rows={3}
            spellCheck={false}
            className="w-full rounded-md border border-border bg-input/40 px-3 py-2 font-mono text-xs"
          />
        </div>
        {err && <div className="text-xs text-destructive">! {err}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-border px-3 py-1.5 text-xs hover:border-muted-foreground"
          >
            cancel
          </button>
          <button
            onClick={submit}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-secondary"
          >
            upsert
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-md border border-primary/40 bg-card p-5 glow-box">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-primary">{title}</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
