import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface RecentConnection {
  host: string;
  authToken?: string;
  lastUsed: number;
}

interface ConnectionState {
  host: string;
  authToken: string;
  connected: boolean;
  version: string | null;
  apiVersion: "v1" | "v2" | null;
  recents: RecentConnection[];
  setHost: (h: string) => void;
  setAuth: (t: string) => void;
  markConnected: (info: { version: string | null; apiVersion: "v1" | "v2" }) => void;
  disconnect: () => void;
  pushRecent: (host: string, authToken?: string) => void;
  loadRecent: (r: RecentConnection) => void;
}

export const useConnection = create<ConnectionState>()(
  persist(
    (set, get) => ({
      host: "",
      authToken: "",
      connected: false,
      version: null,
      apiVersion: null,
      recents: [],
      setHost: (host) => set({ host }),
      setAuth: (authToken) => set({ authToken }),
      markConnected: ({ version, apiVersion }) => set({ connected: true, version, apiVersion }),
      disconnect: () => set({ connected: false, version: null, apiVersion: null }),
      pushRecent: (host, authToken) => {
        const filtered = get().recents.filter((r) => r.host !== host);
        const next = [{ host, authToken, lastUsed: Date.now() }, ...filtered].slice(0, 5);
        set({ recents: next });
      },
      loadRecent: (r) => set({ host: r.host, authToken: r.authToken ?? "" }),
    }),
    {
      name: "chroma-gui-connection",
      partialize: (s) => ({ recents: s.recents }),
    },
  ),
);
