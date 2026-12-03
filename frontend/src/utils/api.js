/* One way to talk to the backend.

     const me = await api.get("/me");
     await api.patch(`/character/${id}`, { changes: { exp: 300 } });

   Every call:
   - adds the base URL,
   - sends objects as JSON (FormData is sent as a form),
   - gives back the answer already read (JSON, text, or null for "no content"),
   - throws an ApiError when it didn't work, with `status` (0 = the server
     couldn't be reached) and `message` (FastAPI's `detail` when there is one).

   Debugging: set LOG_REQUESTS to true to see every request and its answer
   in the browser console. */

// The backend's address, for every request in the app (stores and helpers
// import it; none writes the address itself):
//   development (npm run dev)   http://localhost:8000, where uvicorn runs
//   the desktop app (built)     "" — the backend serves the pages itself,
//                               so requests go to the page's own address
// To point it elsewhere, put VITE_API_URL=http://... in frontend/.env.
export const API_BASE = import.meta.env?.VITE_API_URL ?? (import.meta.env?.DEV ? "http://localhost:8000" : "");

const LOG_REQUESTS = false;

/* ── errors ── */

export class ApiError extends Error {
  constructor(status, message, body = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

// FastAPI says what went wrong in `detail`: a string, or a list of
// validation problems ({ msg, loc }).
function messageOf(body, status) {
  if (typeof body?.detail === "string") return body.detail;
  if (Array.isArray(body?.detail) && body.detail[0]?.msg) return body.detail[0].msg;
  if (typeof body === "string" && body.trim()) return body.trim().slice(0, 200);
  return `server said ${status}`;
}

/* ── the request itself ── */

async function request(method, path, { body, query, keepalive = false } = {}) {
  let url = `${API_BASE}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) params.append(k, String(v));
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const headers = {};

  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  if (LOG_REQUESTS) console.log(`→ ${method} ${url}`, body ?? "");

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      keepalive,
    });
  } catch {
    throw new ApiError(0, "couldn't reach the server");
  }

  // Read the answer once: JSON when it is JSON, otherwise text.
  let data = null;
  if (res.status !== 204) {
    const text = await res.text().catch(() => "");
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
  }

  if (LOG_REQUESTS) console.log(`← ${res.status} ${method} ${url}`, data);

  if (!res.ok) {
    throw new ApiError(res.status, messageOf(data, res.status), data);
  }
  return data;
}

export const api = {
  get: (path, opts) => request("GET", path, opts),
  post: (path, body, opts) => request("POST", path, { ...opts, body }),
  put: (path, body, opts) => request("PUT", path, { ...opts, body }),
  patch: (path, body, opts) => request("PATCH", path, { ...opts, body }),
  del: (path, opts) => request("DELETE", path, opts),
};

export default api;