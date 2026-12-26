import { api } from "./apiconnector";

// What an instructor earns, and the finance team's side of it.

export const getEarnings = () => api.get("/finance/earnings");
export const requestPayout = () => api.post("/finance/payouts");

export const getOverview = () => api.get("/finance/overview");
export const getJournal = (page) => api.get("/finance/journal", { page });
export const runReconciliation = () => api.post("/finance/reconcile");
export const settlePayout = (payoutId, decision, bankReference) =>
  api.post("/finance/payouts/settle", { payoutId, decision, ...(decision === "paid" && { bankReference }) });

export const listDisputes = () => api.get("/finance/disputes");
export const draftDisputeReply = (disputeId) => api.post("/finance/disputes/draft", { disputeId });
export const settleDispute = (disputeId, decision, reply) => api.post("/finance/disputes/settle", { disputeId, decision, reply });
