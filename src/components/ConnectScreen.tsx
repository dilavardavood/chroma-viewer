import { useState } from "react";
import { Terminal, Plug, History, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useConnection } from "@/store/connection";
import { heartbeat, getVersion } from "@/lib/chroma";

export function ConnectScreen() {
  const { host, authToken, recents, setHost, setAuth, markConnected, pushRecent, loadRecent } =
    useConnection();
  const [testing, setTesting] = useState(false);

  async function handleConnect() {
    if (!host.trim()) {
      toast.error("host required");
      return;
    }
    setTesting(true);
    try {
      const hb = await heartbeat({ host: host.trim(), authToken: authToken.trim() || undefined });
      if (!hb.ok) {
        toast.error(`heartbeat failed: ${hb.error ?? `status ${hb.status}`}`);
        return;
      }
      const ver = await getVersion(
        { host: host.trim(), authToken: authToken.trim() || undefined },
        hb.apiVersion,
      );
      const versionStr =
        typeof ver.data === "string" ? ver.data.replace(/"/g, "") : "unknown";
      markConnected({ version: versionStr, apiVersion: hb.apiVersion });
      pushRecent(host.trim(), authToken.trim() || undefined);
      toast.success(`connected · chroma ${versionStr} (${hb.apiVersion})`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "connection failed");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-8 flex items-center gap-3">
          <Terminal className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight glow">
              chroma<span className="text-muted-foreground">_</span>gui
            </h1>
            <p className="text-xs text-muted-foreground">
              {`> vector database console · v0.1.0`}
            </p>
          </div>
        </div>

        <div className="rounded-md border border-border bg-card p-6 glow-box">
          <div className="mb-4">
            <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">
              chromadb host
            </label>
            <input
              autoFocus
              spellCheck={false}
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="http://localhost:8000"
              className="w-full rounded-md border border-border bg-input/40 px-3 py-2 text-sm placeholder:text-muted-foreground/60"
              onKeyDown={(e) => e.key === "Enter" && handleConnect()}
            />
          </div>

          <div className="mb-6">
            <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">
              auth token <span className="opacity-50">(optional)</span>
            </label>
            <input
              type="password"
              spellCheck={false}
              value={authToken}
              onChange={(e) => setAuth(e.target.value)}
              placeholder="bearer token"
              className="w-full rounded-md border border-border bg-input/40 px-3 py-2 text-sm placeholder:text-muted-foreground/60"
              onKeyDown={(e) => e.key === "Enter" && handleConnect()}
            />
          </div>

          <button
            onClick={handleConnect}
            disabled={testing}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-all hover:bg-secondary disabled:opacity-50"
          >
            {testing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plug className="h-4 w-4" />
            )}
            {testing ? "handshake..." : "establish connection"}
          </button>
        </div>

        {recents.length > 0 && (
          <div className="mt-6">
            <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <History className="h-3 w-3" />
              recent
            </div>
            <ul className="space-y-1.5">
              {recents.map((r) => (
                <li key={r.host}>
                  <button
                    onClick={() => loadRecent(r)}
                    className="group flex w-full items-center justify-between rounded-md border border-border/50 bg-surface/50 px-3 py-2 text-left text-xs transition-colors hover:border-primary/60 hover:bg-surface"
                  >
                    <span className="truncate text-foreground/90 group-hover:text-primary">
                      {r.host}
                    </span>
                    <span className="text-muted-foreground">
                      {new Date(r.lastUsed).toLocaleDateString()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
