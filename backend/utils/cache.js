// Small in-process TTL cache for public, read-heavy responses (categories, reviews).
// It is per instance: if the API ever runs on more than one, swap this module for Redis.
const store = new Map();

async function remember(key, ttlMs, load) {
  const hit = store.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  const value = await load();
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

const forget = (key) => store.delete(key);
const clear = () => store.clear();

module.exports = { remember, forget, clear };
