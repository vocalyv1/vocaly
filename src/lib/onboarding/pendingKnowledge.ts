// Connaissances saisies pendant la création de l'agent, avant que le compte existe.
// Les fichiers ne tiennent pas dans localStorage : on garde tout dans IndexedDB (navigateur de l'utilisateur),
// puis /onboarding/enregistrer les envoie une fois l'agent enregistré.

export type PendingKnowledge =
  | { kind: "url"; url: string }
  | { kind: "text"; title: string; content: string }
  | { kind: "file"; file: File };

const DB = "vocaly-onboarding";
const STORE = "knowledge";
const KEY = "pending";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  }).finally(() => db.close());
}

export async function savePendingKnowledge(items: PendingKnowledge[]) {
  await run("readwrite", (s) => s.put(items, KEY));
}

export async function loadPendingKnowledge(): Promise<PendingKnowledge[]> {
  try {
    return (await run<PendingKnowledge[] | undefined>("readonly", (s) => s.get(KEY))) ?? [];
  } catch {
    return [];
  }
}

export async function clearPendingKnowledge() {
  try { await run("readwrite", (s) => s.delete(KEY)); } catch {}
}

export function toFormData(item: PendingKnowledge): FormData {
  const f = new FormData();
  f.set("kind", item.kind);
  f.set("category", "general");
  if (item.kind === "url") f.set("url", item.url);
  if (item.kind === "text") { f.set("title", item.title); f.set("content", item.content); }
  if (item.kind === "file") { f.set("file", item.file); f.set("title", item.file.name); }
  return f;
}

export function describe(item: PendingKnowledge) {
  if (item.kind === "url") return item.url;
  if (item.kind === "text") return item.title;
  return item.file.name;
}
