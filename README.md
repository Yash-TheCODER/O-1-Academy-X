# Nodal

A payments platform you can take apart. Take a bank down, lose a reply, dispute a payment, stop the server half-way, and check that the money still adds up.

**[Open the site](https://study-sphere-yash-rastogi-frontend.vercel.app/)**. There is no sign-up: the whole engine runs in your browser, with sample data.

![The home page: payments flow through three banks into a ledger](docs/home.webp)

## Try this first

1. On the home page, take **Banyan Bank** down. Payments find another bank, and after three failures it is skipped.
2. On **Architecture**, stop the server right after the bank has charged. The payment is recovered and charged once.
3. In the **console**, open **Settlements** and reconcile. Two customers were charged and the bank's reply never came.
4. In **Disputes**, let the assistant draft an answer, change it, and send it.

## What is in it

| | |
| --- | --- |
| **Payments** | UPI, cards and net banking. Idempotency keys, risk rules, routing over three simulated banks, circuit breakers |
| **Charges** | Fee by payment method plus 18% GST, shown on every payment and in every settlement |
| **Disputes** | Money on hold, evidence, the bank's decision, and the charge when a dispute is lost |
| **Ledger** | Double entry, in whole paise, never edited |
| **Reconciliation** | Finds payments whose answer was lost, and closes them correctly |
| **Webhooks** | Signed, stored first, sent again with growing pauses |
| **Assistant** | Claude explains payments, drafts dispute answers and answers questions. It cannot change anything |
| **API** | Everything above over HTTP, with test keys |
| **Courses** | Six short courses on how payments work, sold through the platform itself |

## How it works

`backend/core` holds every rule about money and depends on nothing. With an account it runs on the server with MongoDB. Without one, the same files run in your browser. One test suite checks both.

[**docs/architecture.md**](docs/architecture.md) has the diagrams, the crash table, measured speed, design decisions and the plan for 10,000 payments a second.

The banks and the money are simulated. The first version of this project was an ed-tech marketplace. Payments were the hardest part of it, so that part became the product, and the courses became its first customer.

## Run it

You need Node 20.19 or newer.

Without a database or keys:

```sh
npm install
npm start
```

Everything:

```sh
docker compose up -d                 # MongoDB
cp .env.example .env
cp backend/.env.example backend/.env
npm install
npm --prefix backend install
npm --prefix backend run seed        # sample courses and accounts
npm run dev                          # site on :3000, API on :4000
```

The seed prints two accounts you can log in with. Without a Brevo key, emails such as the sign-up code are printed in the API's console. Without an Anthropic key, the assistant answers with built-in rules.

| Command | What it does |
| --- | --- |
| `npm test` | Pages, the home page scenarios and the crash tests, all on the real engine |
| `npm --prefix backend test` | API and engine tests against a real MongoDB on port 27017 |
| `npm --prefix backend run bench` | Payments per second on your machine |
| `npm run lint` | ESLint for both parts |
| `npm --prefix backend run seed -- --hide-others` | Adds the six courses and unpublishes all others |
| `npm --prefix backend run make-admin -- you@example.com` | Gives an account access to the finance page of the course shop |

## Deploy

**Site (Vercel).** [`vercel.json`](vercel.json) has the build settings. Set `REACT_APP_BASE_URL` to the API address, ending in `/api/v1`, and `REACT_APP_RAZORPAY_KEY` to the public key id.

**API (Render).** Root directory `backend`, start command `npm start`, health check `/health`. [`render.yaml`](render.yaml) lists every variable, and [`backend/.env.example`](backend/.env.example) explains them. Set `ANTHROPIC_API_KEY` to let Claude write the assistant's answers.

Release both together: the site and the API changed in step.

## Where things are

```
backend/
  core/                the payments engine: rules, ledger, risk, routing, disputes
  platform/            its MongoDB store and the workers
  services/            the course shop, and the assistant
  controllers/ routes/ middlewares/ models/
  tests/
src/
  pages/console/       the payments console
  pages/               home, architecture, courses
  console/client.js    decides whether the engine runs here or on the server
  sandbox/             the course shop in the browser
scripts/media/         renders the illustrations (a shader) and the lesson clips
docs/architecture.md
```

## Contact

Yash Kumar Rastogi, [LinkedIn](https://www.linkedin.com/in/yash-kumar-rastogi/), yashykr2002@gmail.com
