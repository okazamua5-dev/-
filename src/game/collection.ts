/** 日用品図鑑：獲得したアイテムIDを localStorage に保存する */
const KEY = 'tissue.dex.v1';
let cache: Set<number> | null = null;
const listeners = new Set<() => void>();

function load(): Set<number> {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    cache = new Set(Array.isArray(raw) ? raw.filter((n) => typeof n === 'number') : []);
  } catch {
    cache = new Set();
  }
  return cache;
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify([...load()]));
  } catch {
    /* 保存できない環境では無視 */
  }
}

export function getCollection(): ReadonlySet<number> {
  return load();
}
export function isCollected(id: number) {
  return load().has(id);
}
/** 獲得を記録。初めての獲得なら true を返す */
export function addToCollection(id: number): boolean {
  const s = load();
  if (s.has(id)) return false;
  s.add(id);
  save();
  listeners.forEach((l) => l());
  return true;
}
export function resetCollection() {
  load().clear();
  save();
  listeners.forEach((l) => l());
}
export function onCollectionChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
