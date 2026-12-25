import { useSyncExternalStore } from "react";
import { request } from "../services/apiconnector";
import { store as appStore } from "../store";
import { completeStep, resetTour } from "../slices/tourSlice";
import { readStored, writeStored } from "../utils/storage";
import { useRequest } from "../hooks/useRequest";

// The console talks to the payments engine through `call`. For visitors the engine runs right
// here in the browser. With an account, the same calls go to the server. The pages cannot tell.

const MERCHANT = "academy";
const STORAGE_KEY = "nodal-sandbox";
const SAVE_PAUSE = 800;

let engine;
let saveTimer;

const loadEngine = () =>
  (engine ??= (async () => {
    const core = await import("../../backend/core/index.mjs");
    let latest;
    const save = (db) => {
      latest = db;
      saveTimer ??= setTimeout(() => {
        saveTimer = undefined;
        writeStored(STORAGE_KEY, latest);
      }, SAVE_PAUSE);
    };
    const saved = readStored(STORAGE_KEY, null);
    const store = core.createMemoryStore({ load: () => saved, save });
    if (!saved) await core.playHistory({ createPlatform: core.createPlatform, store, merchantId: MERCHANT, end: Date.now() });
    return { ...core, store, platform: core.createPlatform({ store }) };
  })());

const inBrowser = async (name, args) => {
  const { platform, explainPayment, draftEvidence, collectFacts, answerFromFacts } = await loadEngine();
  // There is no server here, so the assistant answers with its built-in rules.
  if (name === "explain") return { source: "rules", ...explainPayment(await platform.getPayment(MERCHANT, args[0])) };
  if (name === "draftEvidence") return { source: "rules", ...draftEvidence(await platform.getPayment(MERCHANT, args[0])) };
  if (name === "ask") return { source: "rules", answer: answerFromFacts(args[0], await collectFacts(platform, MERCHANT)) };
  if (name === "reconcile") return platform.reconcile(MERCHANT, { stuckAfter: 0 });
  return platform[name](MERCHANT, ...args);
};

const clean = (query = {}) => Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ""));
const ROUTES = {
  overview: () => ["GET", "/overview"],
  listPayments: (query) => ["GET", "/payments", { params: clean(query) }],
  getPayment: (id) => ["GET", `/payments/${id}`],
  createPayment: (body, key) => ["POST", "/payments", { body, headers: key ? { "Idempotency-Key": key } : undefined }],
  refund: (id, body) => ["POST", `/payments/${id}/refunds`, { body: body ?? {} }],
  listDisputes: () => ["GET", "/disputes"],
  openDispute: (id, reason) => ["POST", `/payments/${id}/dispute`, { body: { reason } }],
  answerDispute: (id, body) => ["POST", `/payments/${id}/dispute/answer`, { body }],
  decideDispute: (id) => ["POST", `/payments/${id}/dispute/decision`],
  ledger: (query) => ["GET", "/ledger", { params: clean(query) }],
  statement: () => ["GET", "/statement"],
  settle: () => ["POST", "/settlements"],
  listSettlements: () => ["GET", "/settlements"],
  reconcile: () => ["POST", "/reconciliations"],
  listReconciliations: () => ["GET", "/reconciliations"],
  settings: () => ["GET", "/settings"],
  updateSettings: (body) => ["PATCH", "/settings", { body }],
  listDeliveries: (query) => ["GET", "/webhooks", { params: clean(query) }],
  replayDelivery: (id) => ["POST", `/webhooks/${id}/replay`],
  signedRequest: (id) => ["GET", `/webhooks/${id}/request`],
  explain: (id) => ["POST", `/payments/${id}/explain`],
  draftEvidence: (id) => ["POST", `/payments/${id}/dispute/draft`],
  ask: (question) => ["POST", "/assistant", { body: { question } }],
  listKeys: () => ["GET", "/keys"],
  createKey: () => ["POST", "/keys"],
  deleteKey: (id) => ["DELETE", `/keys/${id}`],
};
const onServer = async (name, args) => {
  const [method, path, options] = ROUTES[name](...args);
  return (await request(method, `/platform${path}`, options)).data;
};

// ---------- change notifications ----------

let version = 0;
const listeners = new Set();
const changed = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const READS = new Set(["overview", "listPayments", "getPayment", "listDisputes", "ledger", "statement", "listSettlements", "listReconciliations", "settings", "listDeliveries", "signedRequest", "explain", "draftEvidence", "ask", "listKeys"]);
const TOUR_STEPS = { reconcile: "reconcile", settle: "settle", answerDispute: "dispute", ask: "ask" };

export const call = async (name, ...args) => {
  const isSandbox = !appStore.getState().auth.token;
  const result = await (isSandbox ? inBrowser(name, args) : onServer(name, args));
  if (TOUR_STEPS[name]) appStore.dispatch(completeStep(TOUR_STEPS[name]));
  if (name === "updateSettings" && args[0].processor?.up === false) appStore.dispatch(completeStep("outage"));
  if (!READS.has(name)) changed();
  return result;
};

// Loads something and keeps it fresh: any change made through `call` reloads it.
export const useConsole = (name, ...args) => {
  const current = useSyncExternalStore(subscribe, () => version, () => 0);
  return useRequest(() => call(name, ...args), [name, JSON.stringify(args), current]);
};

export const resetSandbox = async () => {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  engine = undefined;
  writeStored(STORAGE_KEY, null);
  appStore.dispatch(resetTour());
  await loadEngine();
  changed();
};

// ---------- live traffic ----------

const TRAFFIC_PAUSE = 1300;
const TRAFFIC_LIMIT = 150; // stops by itself, so a forgotten tab does not run forever

let traffic = { running: false, sent: 0 };
let trafficTimer;
const setTraffic = (next) => {
  traffic = next;
  listeners.forEach((listener) => listener());
};
export const useTraffic = () => useSyncExternalStore(subscribe, () => traffic, () => traffic);

export const stopTraffic = () => {
  clearInterval(trafficTimer);
  setTraffic({ running: false, sent: 0 });
};
export const startTraffic = async () => {
  if (traffic.running) return;
  setTraffic({ running: true, sent: 0 });
  appStore.dispatch(completeStep("traffic"));
  const { randomOrder } = await loadEngine();
  trafficTimer = setInterval(async () => {
    if (document.hidden) return;
    try {
      await call("createPayment", randomOrder(Math.random), crypto.randomUUID());
      if (traffic.running) setTraffic({ running: traffic.sent + 1 < TRAFFIC_LIMIT, sent: traffic.sent + 1 });
      if (!traffic.running) clearInterval(trafficTimer);
    } catch {
      stopTraffic();
    }
  }, TRAFFIC_PAUSE);
};

// On the server a worker delivers webhooks. In the browser, this does.
export const startSandboxWorker = () => {
  const timer = setInterval(async () => {
    if (appStore.getState().auth.token || document.hidden) return;
    const { platform, store } = await loadEngine();
    const due = await store.dueDeliveries(MERCHANT, Date.now());
    if (!due.length) return;
    await platform.deliverWebhooks(MERCHANT);
    changed();
  }, 1000);
  return () => clearInterval(timer);
};

export { loadEngine };
