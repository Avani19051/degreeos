// One fetch wrapper for the whole app. The auth provider registers how to get a token.
type GetToken = () => Promise<string | null>;
let getToken: GetToken = async () => null;
export const setTokenSource = (source: GetToken) => { getToken = source; };

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
  toString() {
    return this.message;
  }
}

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const token = await getToken();
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && !form && { "Content-Type": "application/json" }) },
      body: form ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection and try again.", 0);
  }
  if (res.ok) return res;
  const detail = (await res.json().catch(() => null))?.detail;
  const message = Array.isArray(detail)
    ? detail.map((d: { loc: (string | number)[]; msg: string }) => `${String(d.loc.at(-1)).replaceAll("_", " ")}: ${d.msg}`).join("; ")
    : typeof detail === "string" ? detail : "The server had a problem. Try again in a moment.";
  throw new ApiError(message, res.status);
}

export const apiGet = async <T>(path: string) => (await request("GET", path)).json() as Promise<T>;
export const apiText = async (path: string) => (await request("GET", path)).text();
export const apiPost = async <T>(path: string, body?: unknown) => (await request("POST", path, body)).json() as Promise<T>;
export const apiPatch = async <T>(path: string, body: unknown) => (await request("PATCH", path, body)).json() as Promise<T>;
export const apiDelete = async <T>(path: string) => (await request("DELETE", path)).json() as Promise<T>;
