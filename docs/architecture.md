# Architecture

The site has an interactive version of this page at `/architecture`, where you can stop the server in the middle of a payment.

## Requirements

What it has to do:

- Take a payment by UPI, card or net banking, through one of several banks
- Refund it, in full or in part
- Handle a dispute from the first message to the bank's decision
- Work out fees and GST, and pay merchants what they are owed
- Tell the merchant's own server about every change

What must always be true:

1. A customer is charged at most once for one purchase.
2. Debits equal credits, after every step and every crash.
3. Every change to a payment can be explained later.
4. When it is unclear whether money moved, we wait and ask. We never guess.

## The system

```mermaid
flowchart LR
  console[Console, React] -->|no account| local[Engine in the browser]
  console -->|account| api[API, Express]
  shop[A shop's server] -->|API key| api
  api --> engine[The same engine]
  api --> claude[Claude: words only]
  engine --> banks[Three simulated banks]
  engine --> db[(MongoDB)]
  worker[Worker] <--> db
  worker -->|signed webhooks| receiver[Webhook receiver at the shop]
```

`backend/core` holds all rules about money. It has no imports from outside its own folder. It is given a store, a clock and a source of randomness, so the same files run on the server with MongoDB, in the browser with memory, and in tests with a clock that can be moved.

## One payment

```mermaid
sequenceDiagram
  participant S as Shop
  participant E as Engine
  participant D as Database
  participant B as Bank
  S->>E: pay, with an idempotency key
  E->>D: 1. claim the key
  E->>D: 2. save created, risk checked, sent
  E->>B: 3. charge
  B-->>E: approved
  E->>D: 4. save answered, captured
  E->>D: ledger entry and webhook
  E->>D: view (last)
  E-->>S: captured
```

What happens if the server stops after each step:

| After step | State | Recovery |
| --- | --- | --- |
| 1 | Key claimed, no payment | A retry takes over the claim after 30 seconds, under the same payment id |
| 2 | Sent, bank not called | Reconciliation: the bank has no record, so it is closed as failed |
| 3 | Bank charged, answer lost | Reconciliation: the bank has a record, so it is captured late |
| 4 | Events saved, ledger missing | The repair worker finds events newer than the view and writes the rest |

Step 2 happens before step 3 on purpose. A record that says "sent" is the only way to know that money may have moved.

## Data

| Collection | Index that matters | Why |
| --- | --- | --- |
| `payevents` | `{stream, version}` unique | Two writers cannot both write version 6 |
| `payviews` | `{merchantId, status, createdAt}` | Lists. Can be rebuilt from events |
| `ledgertransactions` | `reference` unique | One event is booked once |
| `paykeys` | `_id` = merchant and key | One key, one payment. Removed after 30 days |
| `paydeliveries` | `nextAt`, partial | Finished deliveries are not in the index |
| `apikeys` | `hash` unique | Only a SHA-256 hash is stored |

About 3.2 KB per payment before indexes.

## Charges

| Event | Debit | Credit |
| --- | --- | --- |
| Card payment of ₹1,000 | Due from bank 1,000 | Merchant 976.40, fees 20, GST 3.60 |
| Refund of ₹1,000 | Merchant 1,000 | Due from bank 1,000 |
| Dispute opened | Merchant 1,000 | Disputes on hold 1,000 |
| Dispute won | Disputes on hold 1,000 | Merchant 1,000 |
| Dispute lost | Disputes on hold 1,000, merchant 590 | Due from bank 1,000, fees 500, GST 90 |

The fee is not returned on a refund, as with most payment gateways.

## AI

Code collects the facts, the model writes, a person decides.

- The model gets no names, emails or card numbers, and no tools.
- It answers in a fixed schema. Evidence that we cannot prove is removed from its draft.
- Text typed by customers is marked as data, not instructions.
- Without a key, on a timeout or on an invalid answer, built-in rules answer instead.
- Every call is logged with its source and its size.

## Speed

`npm --prefix backend run bench`, one Node process and MongoDB on the same four cores, 50 payments at a time:

| Version | Payments a second | Half finish within |
| --- | --- | --- |
| First | 146 | 321 ms |
| Events written in two groups, webhooks moved to a worker | 272 | 179 ms |
| The view saved last, so that a crash can be repaired | 220 | 210 ms |

Two processes on the same machine take 431 a second together. The banks are simulated and answer at once, so this is our own overhead only.

## Growing

| Load | What breaks first | What changes |
| --- | --- | --- |
| 10 a second | Nothing | A second process and a replica set, for safety |
| 1,000 a second | Rate limits and cache in one server's memory, a worker that polls, balances added up from every entry | Redis, a queue, nightly totals per account |
| 10,000 a second, about all of UPI | One database cannot take the writes | Shards by merchant, large ledger accounts split into parts, an event log such as Kafka, one home region per merchant |

## Decisions

| Chosen | Instead of | Why | Cost |
| --- | --- | --- | --- |
| One application | Microservices | The steps of a payment change together | One bug can affect everything |
| MongoDB | PostgreSQL | Already here, and a unique index settles the races | No cheap transaction across collections, so every write must be repeatable |
| Waiting on silence | Trying another bank | Another bank could charge twice | Some customers wait for minutes |
| Webhooks at least once | Exactly once | It cannot be guaranteed over a network | Receivers must ignore repeats |
| Rules for risk | A trained model | No history to learn from, and reasons must be readable | Misses new tricks |

## Not real

The banks, the money and the merchants' servers are simulated. Reconciliation is started by hand. Handling real money in India needs a payment aggregator licence from the RBI, an escrow account and a PCI DSS audit.
