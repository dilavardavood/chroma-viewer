// ChromaDB API client. Uses our server function as a CORS-free proxy.
import { chromaProxy, type ProxyResult, type Json } from "@/server/chroma-proxy";

export interface ConnectionInfo {
  host: string;
  authToken?: string;
}

export type Result<T> = Omit<ProxyResult, "data"> & { data: T | null };

async function call<T>(
  conn: ConnectionInfo,
  path: string,
  method: "GET" | "POST" | "DELETE" | "PUT" = "GET",
  body?: unknown,
): Promise<Result<T>> {
  const res = (await chromaProxy({
    data: {
      host: conn.host,
      path,
      method,
      body: body as Json | undefined,
      authToken: conn.authToken,
    },
  })) as ProxyResult;
  return { ...res, data: res.data as T | null };
}

export async function heartbeat(conn: ConnectionInfo) {
  const v2 = await call<{ "nanosecond heartbeat"?: number }>(conn, "/api/v2/heartbeat");
  if (v2.ok) return { ...v2, apiVersion: "v2" as const };
  const v1 = await call<{ "nanosecond heartbeat"?: number }>(conn, "/api/v1/heartbeat");
  return { ...v1, apiVersion: "v1" as const };
}

export async function getVersion(conn: ConnectionInfo, apiVersion: "v1" | "v2") {
  return call<string>(conn, `/api/${apiVersion}/version`);
}

export interface ChromaCollection {
  id: string;
  name: string;
  metadata?: Record<string, unknown> | null;
  tenant?: string;
  database?: string;
}

const TENANT = "default_tenant";
const DB = "default_database";
const v2Base = `/api/v2/tenants/${TENANT}/databases/${DB}`;

function colPath(apiVersion: "v1" | "v2", suffix = "") {
  return apiVersion === "v2" ? `${v2Base}/collections${suffix}` : `/api/v1/collections${suffix}`;
}

export async function listCollections(conn: ConnectionInfo, apiVersion: "v1" | "v2") {
  return call<ChromaCollection[]>(conn, colPath(apiVersion));
}

export async function createCollection(
  conn: ConnectionInfo,
  apiVersion: "v1" | "v2",
  name: string,
  metadata?: Record<string, unknown>,
) {
  return call<ChromaCollection>(conn, colPath(apiVersion), "POST", {
    name,
    metadata,
    get_or_create: false,
  });
}

export async function deleteCollection(
  conn: ConnectionInfo,
  apiVersion: "v1" | "v2",
  name: string,
) {
  return call<unknown>(conn, colPath(apiVersion, `/${encodeURIComponent(name)}`), "DELETE");
}

export async function countDocuments(
  conn: ConnectionInfo,
  apiVersion: "v1" | "v2",
  collectionId: string,
) {
  return call<number>(conn, colPath(apiVersion, `/${collectionId}/count`));
}

export interface GetResult {
  ids: string[];
  documents: (string | null)[];
  metadatas: (Record<string, unknown> | null)[];
  embeddings?: number[][] | null;
}

export async function getDocuments(
  conn: ConnectionInfo,
  apiVersion: "v1" | "v2",
  collectionId: string,
  opts: { limit?: number; offset?: number } = {},
) {
  return call<GetResult>(conn, colPath(apiVersion, `/${collectionId}/get`), "POST", {
    limit: opts.limit ?? 25,
    offset: opts.offset ?? 0,
    include: ["documents", "metadatas"],
  });
}

export async function addDocuments(
  conn: ConnectionInfo,
  apiVersion: "v1" | "v2",
  collectionId: string,
  payload: { ids: string[]; documents: string[]; metadatas?: (Record<string, unknown> | null)[] },
) {
  return call<unknown>(conn, colPath(apiVersion, `/${collectionId}/add`), "POST", payload);
}

export async function deleteDocuments(
  conn: ConnectionInfo,
  apiVersion: "v1" | "v2",
  collectionId: string,
  ids: string[],
) {
  return call<unknown>(conn, colPath(apiVersion, `/${collectionId}/delete`), "POST", { ids });
}
