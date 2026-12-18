let refresh: Promise<boolean> | undefined;
async function call(path: string, body?: unknown, key?: string) {
  return fetch("/api/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(key ? { "Idempotency-Key": key } : {}),
      "X-ERP": "1",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
}
export async function api<T>(
  path: string,
  body?: unknown,
  key?: string,
): Promise<T> {
  if (body && !navigator.onLine) throw Error("Offline. Reconnect to submit.");
  let res = await call(path, body, key);
  if (res.status === 401 && (!body || key)) {
    if (path === "auth/me" && !res.headers.has("X-Session-Refresh"))
      return null as T;
    refresh ??= call("auth/refresh", {})
      .then((r) => r.ok)
      .finally(() => (refresh = undefined));
    if (await refresh) res = await call(path, body, key);
    else if (path !== "auth/me") window.location.replace("/login");
  }
  if (!res.ok) {
    if (res.status === 401 && path === "auth/me") return null as T;
    throw Error((await res.json()).error.message);
  }
  return res.json();
}
