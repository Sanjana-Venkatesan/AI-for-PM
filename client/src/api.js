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
  remove: (id) => call(`/api/projects/${id}`, "DELETE"),
  keys: () => call("/api/keys"),
  addKey: (key, label) => call("/api/keys", "POST", { key, label }),
  removeKey: (id) => call(`/api/keys/${id}`, "DELETE"),
  get: (id) => call(`/api/projects/${id}`),
  intake: (input, inputType, businessModel) => call("/api/projects/intake", "POST", { input, inputType, businessModel }),
  create: (input, inputType, businessModel, clarifications) => call("/api/projects", "POST", { input, inputType, businessModel, clarifications }),
  saveSegments: (id, segments) => call(`/api/projects/${id}/segments`, "PUT", { segments }),
  personas: (id) => call(`/api/projects/${id}/personas`, "POST"),
  evaluate: (id) => call(`/api/projects/${id}/evaluate`, "POST"),
  runTest: (id, prompt) => call(`/api/projects/${id}/tests`, "POST", { prompt }),
  deleteTest: (id, testId) => call(`/api/projects/${id}/tests/${testId}`, "DELETE"),
  ask: (id, question, personaIds, images) => call(`/api/projects/${id}/chat`, "POST", { question, personaIds, images }),
  deleteTurn: (id, turnId) => call(`/api/projects/${id}/chat/${turnId}`, "DELETE"),
  rename: (id, title) => call(`/api/projects/${id}/title`, "PUT", { title }),
  updateInput: (id, input, inputType, businessModel, clarifications) => call(`/api/projects/${id}/input`, "PUT", { input, inputType, businessModel, clarifications }),
  saveAssumptions: (id, assumptions) => call(`/api/projects/${id}/assumptions`, "PUT", { assumptions }),
  genAssumptions: (id) => call(`/api/projects/${id}/assumptions/generate`, "POST"),
  testAssumptions: (id) => call(`/api/projects/${id}/assumptions/test`, "POST"),
  logAssumption: (id, aid, body) => call(`/api/projects/${id}/assumptions/${aid}`, "PATCH", body),
};