import { createServerFn } from "@tanstack/react-start";

export interface ProxyInput {
  host: string;
  path: string;
  method?: "GET" | "POST" | "DELETE" | "PUT";
  body?: unknown;
  authToken?: string;
}

export type Json = string | number | boolean | null | { [k: string]: Json } | Json[];

export interface ProxyResult<T extends Json = Json> {
  status: number;
  ok: boolean;
  data: T | null;
  error?: string;
}

export const chromaProxy = createServerFn({ method: "POST" })
  .inputValidator((input: ProxyInput) => {
    if (!input || typeof input !== "object") throw new Error("Invalid payload");
    if (!input.host || !input.path) throw new Error("Missing host or path");
    return input;
  })
  .handler(async ({ data }) => {
    const { host, path, method = "GET", body, authToken } = data;
    const cleanHost = host.replace(/\/+$/, "");
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${cleanHost}${cleanPath}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    try {
      const upstream = await fetch(url, {
        method,
        headers,
        body:
          method === "GET" || method === "DELETE" || body == null
            ? undefined
            : JSON.stringify(body),
      });
      const text = await upstream.text();
      let parsed: Json = text;
      try {
        parsed = text ? (JSON.parse(text) as Json) : null;
      } catch {
        /* keep text */
      }
      const result: ProxyResult = { status: upstream.status, ok: upstream.ok, data: parsed };
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upstream request failed";
      const result: ProxyResult = { status: 0, ok: false, data: null, error: message };
      return result;
    }
  });
