async function call(path, method = "GET", body) {
  const res = await fetch(path, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const api = {
  me: () => call("/api/auth/me"),
  google: (credential) => call("/api/auth/google", "POST", { credential }),
  logout: () => call("/api/auth/logout", "POST"),
  list: () => call("/api/projects"),
  get: (id) => call(`/api/projects/${id}`),
  create: (input, inputType) => call("/api/projects", "POST", { input, inputType }),
  saveSegments: (id, segments) => call(`/api/projects/${id}/segments`, "PUT", { segments }),
  personas: (id) => call(`/api/projects/${id}/personas`, "POST"),
  evaluate: (id) => call(`/api/projects/${id}/evaluate`, "POST"),
};
