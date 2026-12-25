const { describe, test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { api, connect, disconnect, reset, createUser } = require("./helpers");
const { createMemoryStore, createPlatform, draftEvidence, playHistory, isBalanced } = require("../core/index.mjs");
const { createMongoStore } = require("../platform/mongoStore");
const { PayEvent, PayView, ApiKey, AssistantCall } = require("../platform/models");

const M = "merchant-1";
const customer = { name: "Asha", email: "asha@example.com" };
const order = (extra = {}) => ({ amount: 149900, instrument: { test: "ok" }, customer, description: "Annual plan", ...extra });

before(() => connect("platform"));
after(disconnect);
beforeEach(reset);

// The same rules must hold in the browser and on the server, so every check runs on both.
for (const [name, createStore] of [["memory", createMemoryStore], ["mongo", createMongoStore]]) {
  describe(`payments on the ${name} store`, () => {
    let store, platform, clock;
    beforeEach(() => {
      clock = Date.now();
      store = createStore();
      platform = createPlatform({ store, now: () => clock, random: () => 0.5 });
    });
    const pay = async (extra, key) => (await platform.createPayment(M, order(extra), key)).payment;
    const balanced = async () => (await platform.ledger(M)).balanced;

    test("a payment is captured, and the fee and GST are split out", async () => {
      const payment = await pay({ instrument: { test: "ok_card" } });
      assert.equal(payment.status, "captured");
      assert.deepEqual([payment.fee, payment.tax, payment.net], [2998, 540, 146362]);
      const { journal, events } = await platform.getPayment(M, payment.id);
      assert.equal(journal.length, 1);
      assert.ok(isBalanced(journal[0].entries));
      assert.deepEqual(events.map(({ type }) => type), ["created", "risk_checked", "sent", "answered", "captured"]);
    });

    test("the same key pays once, even when 20 requests arrive together", async () => {
      const results = await Promise.allSettled(Array.from({ length: 20 }, () => platform.createPayment(M, order(), "key-1")));
      const ids = new Set(results.filter(({ status }) => status === "fulfilled").map(({ value }) => value.payment.id));
      assert.equal(ids.size, 1);
      assert.equal((await platform.listPayments(M)).total, 1);
      assert.equal((await platform.createPayment(M, order(), "key-1")).repeated, true);
      await assert.rejects(platform.createPayment(M, order({ amount: 500 }), "key-1"), { code: "key_reused" });
    });

    test("a processor that is down is skipped, then left alone, then tried again", async () => {
      await platform.updateSettings(M, { processor: { id: "banyan", up: false } });
      for (let i = 0; i < 3; i++) {
        const payment = await pay({ customer: { name: "A", email: `a${i}@example.com` } });
        assert.deepEqual(payment.attempts.map(({ processor, outcome }) => [processor, outcome]), [["banyan", "unavailable"], ["teak", "approved"]]);
      }
      const during = await pay({ customer: { name: "B", email: "b@example.com" } });
      assert.equal(during.attempts.length, 1, "the open breaker saves the customer a failed attempt");

      await platform.updateSettings(M, { processor: { id: "banyan", up: true } });
      clock += 21_000;
      const later = await pay({ customer: { name: "C", email: "c@example.com" } });
      assert.equal(later.processor, "banyan");
      assert.equal((await platform.overview(M)).processors[0].breaker, "closed");
    });

    test("one merchant's outage does not open the breaker for another", async () => {
      await platform.updateSettings(M, { processor: { id: "banyan", up: false } });
      for (let i = 0; i < 4; i++) await pay({ customer: { name: "A", email: `a${i}@example.com` } });
      const { payment } = await platform.createPayment("merchant-2", order());
      assert.equal(payment.processor, "banyan");
    });

    test("a lost reply is never sent to a second bank, and reconciliation finds the charge", async () => {
      const payment = await pay({ instrument: { test: "lost_reply" } });
      assert.equal(payment.status, "pending");
      assert.equal(payment.attempts.length, 1);
      clock += 3 * 60_000;
      const report = await platform.reconcile(M);
      assert.equal(report.captured.length, 1);
      assert.equal((await platform.getPayment(M, payment.id)).payment.status, "captured");
      assert.equal((await platform.reconcile(M)).captured.length, 0);
      assert.ok(await balanced());
    });

    test("a declined payment is not tried at another bank", async () => {
      const payment = await pay({ instrument: { test: "low_funds" } });
      assert.equal(payment.status, "failed");
      assert.equal(payment.attempts.length, 1);
      assert.equal(payment.failure.code, "insufficient_funds");
    });

    test("risk: stolen cards and bursts are stopped before a bank sees them", async () => {
      assert.equal((await pay({ instrument: { test: "stolen" } })).failure.code, "blocked_by_risk");
      const burst = [];
      for (let i = 0; i < 6; i++) burst.push(await pay({ amount: 100, customer: { name: "Bot", email: "bot@example.com" } }));
      assert.equal(burst.at(-1).status, "failed");
      assert.equal(burst.at(-1).attempts.length, 0);
      await platform.updateSettings(M, { risk: { enabled: [] } });
      assert.equal((await pay({ instrument: { test: "stolen" } })).status, "captured");
    });

    test("refunds never return more than was paid, even when two are sent at once", async () => {
      const { id } = await pay();
      const results = await Promise.allSettled([platform.refund(M, id, { amount: 100000 }), platform.refund(M, id, { amount: 100000 })]);
      assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1);
      await assert.rejects(platform.refund(M, id, { amount: 60000 }), { code: "refund_too_large" });
      assert.equal((await platform.refund(M, id)).status, "refunded");
      assert.ok(await balanced());
    });

    test("dispute won: the money is held, then returned", async () => {
      const { id, net } = await pay({ instrument: { test: "ok_card" } });
      await platform.openDispute(M, id, "not_received");
      const held = await platform.statement(M);
      assert.equal(held.disputesHeld, 149900);
      assert.equal(held.due, net - 149900);
      await assert.rejects(platform.refund(M, id), { code: "dispute_open" });
      await assert.rejects(platform.decideDispute(M, id), { code: "dispute_waiting" });
      await platform.answerDispute(M, id, { items: ["receipt", "access_log"] });
      assert.equal((await platform.decideDispute(M, id)).dispute.status, "won");
      const after = await platform.statement(M);
      assert.deepEqual([after.disputesHeld, after.disputesLost, after.due], [0, 0, net]);
      assert.ok(await balanced());
    });

    test("dispute lost: no answer before the deadline costs the money and a charge", async () => {
      const { id, net } = await pay();
      await platform.openDispute(M, id, "not_recognised");
      clock += 8 * 24 * 60 * 60_000;
      assert.equal((await platform.decideDispute(M, id)).dispute.status, "lost");
      const statement = await platform.statement(M);
      assert.deepEqual([statement.disputesHeld, statement.disputesLost, statement.disputeCharges], [0, 149900, 59000]);
      assert.equal(statement.due, net - 149900 - 59000);
      assert.ok(await balanced());
    });

    test("settlement pays exactly what the ledger owes, once", async () => {
      const a = await pay({ instrument: { test: "ok_card" } });
      const b = await pay({ customer: { name: "B", email: "b@example.com" } });
      const { amount, payments } = await platform.settle(M);
      assert.deepEqual([amount, payments], [a.net + b.net, 2]);
      await assert.rejects(platform.settle(M), { code: "nothing_to_settle" });
      assert.equal((await platform.statement(M)).due, 0);
      await platform.refund(M, a.id); // after payout: we now collect it from the next settlement
      assert.equal((await platform.statement(M)).due, -a.amount);
      assert.ok(await balanced());
    });

    test("webhooks: failures are retried with growing pauses until the endpoint is back", async () => {
      await platform.updateSettings(M, { endpointUp: false });
      const { id } = await pay();
      const delivery = async () => (await platform.getPayment(M, id)).deliveries[0];
      assert.equal((await delivery()).status, "waiting", "the payment did not wait for it");
      await platform.deliverWebhooks(M);
      assert.equal((await delivery()).status, "retrying");
      await platform.deliverWebhooks(M);
      assert.equal((await delivery()).attempts.length, 1, "not before the pause is over");
      clock += 5_000;
      await platform.deliverWebhooks(M);
      assert.equal((await delivery()).attempts.length, 2);
      await platform.updateSettings(M, { endpointUp: true });
      clock += 15_000;
      await platform.deliverWebhooks(M);
      assert.deepEqual([(await delivery()).status, (await delivery()).attempts.map(({ status }) => status)], ["delivered", [503, 503, 200]]);
    });

    test("webhooks are signed, and a receiver can check them", async () => {
      const { id } = await pay();
      const [delivery] = (await platform.getPayment(M, id)).deliveries;
      const { secret, header, body } = await platform.signedRequest(M, delivery.id);
      const [time, signature] = header.split(",").map((part) => part.split("=")[1]);
      const expected = createHmac("sha256", secret).update(`${time}.${body}`).digest("hex");
      assert.equal(signature, expected);
      assert.equal(JSON.parse(body).payment.id, id);
      assert.equal((await platform.signedRequest(M, delivery.id)).secret, secret, "the secret stays the same");
      await assert.rejects(platform.signedRequest("merchant-2", delivery.id), { code: "not_found" });
    });

    test("a crash after the events are saved is repaired: journal, webhook and view", async () => {
      const { postJournal, addDelivery, savePayment } = store;
      const crash = async () => { throw new Error("server stopped"); };
      Object.assign(store, { postJournal: crash, addDelivery: crash });
      await assert.rejects(pay({}, "key-crash"), /server stopped/);
      Object.assign(store, { postJournal, addDelivery, savePayment });
      assert.equal((await platform.ledger(M)).total, 0, "the bank charged, but the ledger does not know yet");

      assert.equal(await platform.repair(), 0, "a payment still in progress is left alone");
      clock += 11_000;
      assert.equal(await platform.repair(), 1);
      const { payment, journal, deliveries } = await platform.getPayment(M, (await platform.listPayments(M, { status: "captured" })).payments[0].id);
      assert.deepEqual([payment.status, journal.length, deliveries.length], ["captured", 1, 1]);
      assert.equal(await platform.repair(), 0);
      assert.ok(await balanced());
    });

    test("a key whose first request crashed can be used again, and still pays once", async () => {
      const { appendEvents } = store;
      store.appendEvents = async () => { throw new Error("server stopped"); };
      await assert.rejects(pay({}, "key-1"), /server stopped/);
      store.appendEvents = appendEvents;
      await assert.rejects(pay({}, "key-1"), { code: "conflict" });
      clock += 31_000;
      const retries = await Promise.allSettled([pay({}, "key-1"), pay({}, "key-1")]);
      assert.ok(retries.some(({ status }) => status === "fulfilled"));
      assert.equal((await platform.listPayments(M)).total, 1);
    });

    test("one merchant cannot see or change another's payment", async () => {
      const { id } = await pay();
      await assert.rejects(platform.getPayment("someone-else", id), { status: 404 });
      await assert.rejects(platform.refund("someone-else", id), { status: 404 });
      assert.equal((await platform.listPayments("someone-else")).total, 0);
    });
  });
}

test("both stores report the same numbers for the same day of traffic", async () => {
  const end = Date.UTC(2026, 5, 15, 9);
  const results = [];
  for (const store of [createMemoryStore(), createMongoStore()]) {
    await playHistory({ createPlatform, store, merchantId: M, end });
    const platform = createPlatform({ store, now: () => end });
    const overview = await platform.overview(M);
    results.push({ ...overview, latest: overview.latest.length, statement: await platform.statement(M), page: (await platform.listPayments(M, { status: "captured", page: 2 })).total });
  }
  assert.deepEqual(results[1], results[0]);
  assert.ok(results[0].ledger.balanced);
});

test("a payment view can be rebuilt from its events", async () => {
  const platform = createPlatform({ store: createMongoStore() });
  const { payment } = await platform.createPayment(M, order());
  await PayView.collection.deleteMany({});
  await platform.rebuild(M, payment.id);
  assert.deepEqual((await platform.listPayments(M)).payments[0], payment);
  assert.equal((await platform.ledger(M)).total, 1, "rebuilding must not record the money twice");
});

test("the sample day is complete at any hour: two lost payments, and an open dispute that can be won", async () => {
  const day = Date.parse("2026-12-25T00:00:00Z");
  await Promise.all(Array.from({ length: 24 }, async (_, hour) => {
    const store = createMemoryStore();
    const end = day + hour * 3600_000;
    await playHistory({ createPlatform, store, merchantId: M, end });
    const platform = createPlatform({ store, now: () => end });
    const open = (await platform.listDisputes(M)).filter(({ dispute }) => dispute.status === "open");
    assert.equal(open.length, 1, `hour ${hour}`);
    assert.deepEqual(draftEvidence({ payment: open[0] }).missing, [], `hour ${hour}`);
    assert.equal((await platform.reconcile(M, { stuckAfter: 0 })).captured.length, 2, `hour ${hour}`);
    assert.ok((await platform.ledger(M)).balanced, `hour ${hour}`);
  }));
});

test("API: keys are shown once, stored hashed, and work for payments", async () => {
  const { auth, id } = await createUser("Instructor");
  const { body } = await api("post", "/platform/keys").set(auth);
  const { key } = body.data;
  assert.ok(!JSON.stringify(await ApiKey.find().lean()).includes(key));
  const withKey = { Authorization: `Bearer ${key}`, "Idempotency-Key": "abc" };

  const first = await api("post", "/platform/payments").set(withKey).send(order());
  assert.equal(first.status, 201);
  assert.equal(first.body.data.payment.merchantId, id);
  const again = await api("post", "/platform/payments").set(withKey).send(order());
  assert.equal(again.status, 200);
  assert.equal(again.get("Idempotent-Replay"), "true");
  assert.equal(again.body.data.payment.id, first.body.data.payment.id);

  assert.equal((await api("get", "/platform/keys").set(withKey)).status, 403, "a key cannot create more keys");
  assert.equal((await api("get", "/platform/overview")).status, 401);
  assert.equal((await api("get", "/platform/overview").set("Authorization", "Bearer nd_test_wrong")).status, 401);
  const bad = await api("post", "/platform/payments").set(withKey).send(order({ amount: 10.5 }));
  assert.equal(bad.status, 400);
  assert.equal(await PayEvent.countDocuments({ type: "created" }), 1);
});

test("assistant: answers without a key, from facts only, and logs each call", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const { auth } = await createUser();
  const { body } = await api("post", "/platform/payments").set(auth).send(order({ instrument: { test: "low_funds" } }));
  const { id } = body.data.payment;
  const explained = await api("post", `/platform/payments/${id}/explain`).set(auth);
  assert.equal(explained.body.data.source, "rules");
  assert.match(explained.body.data.detail, /not have enough money/);
  const asked = await api("post", "/platform/assistant").set(auth).send({ question: "Why are payments failing?" });
  assert.match(asked.body.data.answer, /insufficient funds/);
  assert.equal(await AssistantCall.countDocuments(), 2);
});
