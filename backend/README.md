# Sunni Jama Masjid · Express backend

Install Node.js 24 LTS with npm. Start your MongoDB service or use Atlas. Run these commands from the backend folder.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad.exe .env
npm.cmd ci
npm.cmd run setup
npm.cmd run dev
```

Use the previous database and .env if upgrading. The first setup prompts for a username and a hidden password of at least 12 characters. Existing administrators stay in place. No shared login or sample records are provided.

Check [API health](http://localhost:5000/api/health). The backend can run independently. For development start the matching frontend on http://127.0.0.1:5173. For a single server, run the build inside the adjacent frontend folder, then use `npm.cmd start` in this folder. Without a built frontend the root URL may return 404 while /api works normally.

## Source guide

| Path | Responsibility |
| --- | --- |
| src/server.js | Startup, MongoDB connection and recurring jobs |
| src/app.js | Express application, webhook parsing, route registration and optional static hosting |
| src/routes | Auth, published accounts, admin settings, entries, rentals, exports and verification |
| src/domain | Server validation, form categories, visibility, totals and rental pricing |
| src/db | MongoDB connections, indexes, queries and posting entries |
| src/middleware | Origin, sessions, admin checks, HTTP headers and rate limits |
| src/services | Razorpay, WhatsApp, receipt PDFs, statements and monthly archive |
| src/utils | Password and session helpers |
| scripts | First admin and password recovery |
| assets | PDF fonts and their licenses |
| tests | Node test suite and Express integration tests |

## MongoDB

Local default is `MONGODB_URI=mongodb://127.0.0.1:27017/sjm_accounts`. For Atlas, put the cluster's connection URI with its database user and URL-encoded password in MONGODB_URI. Set `DB_NAME=sjm_accounts`, restrict access to the application host's IP and grant the database user read/write and index creation access on that database only. DB_NAME takes precedence over the URI's database. Never commit .env or paste provider secrets into chat.

If setup cannot connect, check the MongoDB service, Atlas access list, database user, encoded password, DNS and database name. Use a dedicated database other than test, admin, local or config. Do not open index.html directly. Use the exact APP_URL, including the port. Change both PORT and APP_URL if port 5000 is occupied. Restart after any .env change.

## Access and day-to-day use

| Role | What they can do |
| --- | --- |
| Guest | See published income, expenses, balances, monthly summaries and registers. Verify a receipt. Donate or pay outstanding rent after payment activation. |
| Viewer | All guest features plus signed-in PDF reports and CSV downloads of published records. |
| Admin | Manage both funds, issue and return items, record payments, void incorrect manual entries, access private data, export full ledgers, create or disable viewers and change publication settings. |

- **Settings** mein Madrasa ka actual naam set karein. Default naam “Madrasa” hai. New receipts preserve the names configured at issue time. The mosque illustration and watermark are decorative. They do not identify the actual building.
- **Settings → Create viewer** creates a download account. Disabling a viewer revokes existing logins. The installation owner can run `npm.cmd run reset-password` in a trusted terminal to reset an existing account. There is no default admin or public signup.
- **Dashboard** se Masjid Income, Masjid Expenses, Madrasa Income ya Madrasa Expenses chunein. Party, amount, date, purpose, payment mode aur zarurat par reference bharein. Income ki receipt aur kharch ka voucher alag banta hai. Notes private rakhein. Public purpose mein phone ya bank detail na likhein.
- **Receipts** mein ID, naam, number ya reference se search karein. Galat manual entry ko reason ke saath Void karke sahi entry dubara banayen. Void record history mein rehta hai aur total se hat jata hai. Razorpay refunds gateway se initiate karein.
- The public homepage opens on all-time totals. Settings controls published income, expenses, balance, names, fund breakdown, dates and registers. With either total hidden, the public balance is hidden too. Public lists require fund and date visibility. Private numbers, addresses, payment references and notes stay out of the public lists and viewer exports. Names are initially visible. Use the hide-name option or turn off names in Settings if required. Public information can still be copied manually. Built-in report downloads check the session on the server.
- **Verify receipt** is open to everyone with a complete ID. A printed QR code opens the same check. It reveals the name, date, amount, account and validity, even if a name is hidden in public lists. Keep the ID private. A guest's own confirmed payment has a separate order-bound receipt download valid for 24 hours. It grants no access to report files.

## Rental registers

1. Open **Dashboard → Masjid → Rentals** or **Dashboard → Madrasa → Rentals**. Add an item with stock, rate per unit and daily or fixed billing. Use the pencil to change the rate, stock or availability.
2. Choose **Issue on rent**. Fill in borrower, quantity, issue and due dates. Confirm the agreed rate. The rate is saved with that hire. Future changes do not reprice existing hires.
3. Fixed rent is quantity × rate once. Daily rent is quantity × rate × calendar days, including issue and return dates. Today counts for an open hire. The due date only marks overdue items. Use **Record return** to stop charging and release stock. Outstanding rent remains collectible after return.
4. **Collect rent** accepts partial or full amounts. Only money received enters that fund's income. The receipt links back to its hire. Do not also enter it as manual income. Voiding a manual rental payment restores the unpaid amount. An unpaid, unreturned issue can be cancelled with a reason.
5. With online payments and public rental visibility enabled, a visitor can open **Reports → Rental register → Pay rent**, check borrower and item, then enter payer name, mobile and an amount up to the outstanding rent. Anyone can pay on behalf of a borrower. The payer's number is private. A pending checkout reserves this rental for up to five minutes. After an interrupted checkout check the ledger and gateway before starting another payment. Reconcile delayed captures or excess payments in the gateway before correcting the balance.

## Monthly reports

Choose the period and fund on **Reports** or an admin ledger. Select a month and **Download PDF**. The monthly menu includes the most recent year plus earlier months represented by the selected dates. Choose custom dates for any other period. CSV files contain the complete selected register for the date range, independent of its search box. Rental stock is current and rental history covers all dates.

While the server is running it checks on startup and hourly for the last closed IST month and earlier months with entries. It stores combined admin statements in MongoDB's monthlyPDFs collection and regenerates them after corrections. Downloading a closed month's full combined admin statement also refreshes it on demand. Current, filtered and viewer statements use the current publication permissions. Income-only and expense-only PDFs are on the corresponding admin ledgers.

## Razorpay payments

Payments start disabled. Test only with an isolated database and test credentials. Keep all credentials on the server.

1. For sandbox testing set `DB_NAME=sjm_sandbox_test`. Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET. Test key IDs require a database name ending in _test. Set up the admin in that database. Use separate credentials and a separate non-test database for real collections.
2. Configure automatic capture and a webhook at your HTTPS origin followed by `/api/payments/webhook`. Subscribe to `payment.captured`, `order.paid` and `refund.processed`. The webhook secret must match the server setting.
3. Restart the service. In **Settings** enable acceptance of donations and rent and save. For online rent also enable income, separate funds, date filters, public transactions and public rental registers.
4. Guests can choose their fund and enter a custom INR amount, name and Indian mobile number. The reason defaults to Chanda. The app accepts ₹1 to ₹1,00,00,000 per entry, subject to the merchant and payment method limits. A rental payment cannot exceed the current amount due.
5. The server creates the order in paise, verifies checkout signature, order and captured amount and accepts signed webhook events. A repeated confirmation posts the same order once. A processed refund is recorded as an expense in the original fund. Keep payment IDs for reconciliation. If an interrupted payment was debited, check Razorpay and the ledger before trying again. The app does not initiate refunds or reconcile provider fees automatically.

## WhatsApp receipts

Manual only. Enter the recipient's Indian mobile number and record their consent. Save the entry, download its PDF, open WhatsApp from the receipt and attach the PDF manually. No Meta credentials or automatic messages are used.

## Deployment and testing

Use a single public HTTPS origin. When deploying the frontend separately, configure a reverse proxy that sends /api to the Node service and preserves the request origin, cookies and raw webhook body. Set APP_URL to the exact public origin. In production use NODE_ENV=production, HOST=0.0.0.0 and the platform PORT. Set TRUST_PROXY_HOPS only according to your trusted proxy chain. Keep database access restricted and back up the data regularly. Check /api/health during deployment.

Run npm run setup against the target database once. If a setup job cannot read input, inject SETUP_USERNAME and SETUP_PASSWORD into that one job, then remove them. They are not needed by the running web application.

For full integration testing, set TEST_MONGODB_URI to a dedicated local MongoDB instance and run npm test. Tests create a uniquely named temporary database and remove it afterwards. Without this variable the MongoDB tests are skipped. The page-serving test runs if a frontend build exists. Payment and WhatsApp providers are simulated in tests. Validate real sandbox credentials before accepting money or sending receipts.
