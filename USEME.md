# Using the HRMS Platform

A complete, beginner-friendly guide to running this platform and using everything in it —
written so that anyone (not just a developer) can get it running and understand what
every screen does. It covers all twelve building blocks of the product: Landing site →
Auth → Dashboard → Hotel PMS → Restaurant POS → Inventory ERP → Finance → CRM → Reports →
Admin → Integrations → AI.

## Table of contents

1. [What this platform is](#1-what-this-platform-is)
2. [Words you'll see everywhere (glossary)](#2-words-youll-see-everywhere-glossary)
3. [First-time setup](#3-first-time-setup)
4. [Your first 15 minutes](#4-your-first-15-minutes)
5. [Roles: who can do what](#5-roles-who-can-do-what)
6. [Becoming a platform super admin (optional)](#6-becoming-a-platform-super-admin-optional)
7. [Tour of every module](#7-tour-of-every-module)
8. [Common day-to-day workflows](#8-common-day-to-day-workflows)
9. [Enabling optional integrations](#9-enabling-optional-integrations)
10. [Running checks (for developers)](#10-running-checks-for-developers)
11. [Troubleshooting / FAQ](#11-troubleshooting--faq)

---

## 1. What this platform is

This is one web application that runs a hotel, a restaurant, or both, end to end:
bookings and check-in/out, restaurant orders and kitchen tickets, stock and purchasing,
accounting, customer loyalty, reporting, staff/admin controls, third-party connections
(payments, messaging, printers), and an AI assistant. It's built as a **multi-tenant
SaaS** — meaning many different businesses ("organizations") can each have their own
private data on the same running app, completely isolated from each other.

You don't need to understand the code to use it. Sections 3–9 below are the "user manual"
part; Section 10 is only for people editing the code.

## 2. Words you'll see everywhere (glossary)

| Term                                    | Meaning                                                                                                                                                                                                                                                                     |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Organization** (also called "tenant") | One business account on the platform — e.g. one hotel group. Everything you create (rooms, orders, staff, money) belongs to your organization and no one else can see it.                                                                                                   |
| **Member**                              | A person who belongs to your organization, with a role (Owner/Admin/Manager/Staff).                                                                                                                                                                                         |
| **Role / RBAC**                         | "Role-Based Access Control" — what each member is allowed to click and change, based on their role.                                                                                                                                                                         |
| **Platform admin**                      | A completely separate, higher-level account that can see _every_ organization on the whole server. Normal members never have this. See Section 6.                                                                                                                           |
| **PMS**                                 | "Property Management System" — the hotel side (rooms, reservations, housekeeping).                                                                                                                                                                                          |
| **POS**                                 | "Point of Sale" — the restaurant side (tables, orders, billing).                                                                                                                                                                                                            |
| **Ledger / Journal entry**              | An accounting record. Every sale, payment, or expense automatically creates one — you don't need accounting knowledge to use the app, but Finance module screens use this language.                                                                                         |
| **Webhook**                             | A message an external service (like Stripe) sends back to this app automatically, e.g. "this payment succeeded." You don't click anything for this to happen.                                                                                                               |
| **Simulated / Template mode**           | A safe placeholder behavior the app uses for a feature (like sending WhatsApp messages or AI chat) when you haven't connected the real external service yet. Nothing breaks — it just doesn't reach the outside world until you add the credentials described in Section 9. |

---

## 3. First-time setup

**Before you start, install:**

- [Node.js](https://nodejs.org) version 20 or later
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (used to run the database)

**Then, in a terminal, inside the project folder:**

```bash
# 1. Install all dependencies (takes a couple of minutes the first time)
npm install

# 2. Start the database and cache (Postgres + Redis) in the background
docker compose -f docker/docker-compose.yml up -d

# 3. Create your local environment file from the template
cp .env.example .env
```

> On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Now open the new `.env` file in any text editor and fill in these values (the rest of the
file can stay blank — see Section 9 for what they're for):

```
DATABASE_URL="postgresql://hrms:hrms@localhost:5433/hrms_dev?schema=public"
REDIS_URL="redis://localhost:6379"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
BETTER_AUTH_URL="http://localhost:3000"
BETTER_AUTH_SECRET=paste-a-random-secret-here
```

To generate a value for `BETTER_AUTH_SECRET`, run:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

and paste the result in. The `DATABASE_URL`/`REDIS_URL`/`NEXT_PUBLIC_APP_URL` values above
already match the Docker setup — you don't need to change them for local use.

**Finally:**

```bash
# 4. Create all the database tables
npm run db:migrate

# 5. Start the app
npm run dev
```

Open **http://localhost:3000** in your browser. You should see the landing page.

---

## 4. Your first 15 minutes

1. Click **Sign up** (or go to `/register`). Fill in:
   - Your name
   - Your business name (this becomes your organization — no separate step needed)
   - Email and password
2. Submit — you're taken straight to `/dashboard`. This is your home screen from now on.
3. Look at the left sidebar: **Dashboard, Hotel PMS, Restaurant POS, Inventory ERP,
   Finance, CRM, Reports, Admin, Integrations, AI.** Every one of these is a full module,
   covered in [Section 7](#7-tour-of-every-module).
4. A brand-new organization has no rooms, menu items, or stock yet. A sensible first path:
   - **Hotel:** Hotel PMS → Room Types → add a room type → Rooms → add a few rooms →
     Reservations → New Reservation.
   - **Restaurant:** Restaurant POS → Menu → add categories/items → Tables → add tables →
     Orders → New Order.
5. Invite your team from **Admin → Members** (see Section 5 for what each role can do).

---

## 5. Roles: who can do what

Every member of your organization has exactly one role, set when they're invited (and
changeable later from **Admin → Members**):

| Role        | Can do                                                                                                                                                                                                                 |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Owner**   | Everything — including things Admin can't: deleting the organization and managing fine-grained access control. There's exactly one of these per organization (whoever registered it, unless ownership is transferred). |
| **Admin**   | Almost everything: manage staff, all operational modules, and organization Settings.                                                                                                                                   |
| **Manager** | Full day-to-day access to PMS, POS, Inventory, and CRM; can view (not edit) Finance; can't manage staff.                                                                                                               |
| **Staff**   | Front-of-house access: full POS, view-only PMS/Inventory/CRM. Good for a cashier or waiter account.                                                                                                                    |

To invite someone: **Admin → Members → Invite**. Enter their email and pick a role. Since
outgoing email isn't connected yet by default (see Section 9), the invite link is also
shown directly on screen — copy it and send it to them yourself (WhatsApp, Slack, etc.).
They open the link at `/accept-invitation`, sign in or create an account with that exact
email, and accept.

---

## 6. Becoming a platform super admin (optional)

Everything above is scoped to _your_ organization. There's also a separate, higher-level
console for whoever runs the platform itself, which can see and manage **every**
organization on the server — useful if you're the one hosting this for multiple
customers, not if you're just running one hotel/restaurant.

There is intentionally no button to grant this to yourself (for security). Instead, run
this from a terminal on the server:

```bash
npm run admin:grant -- you@example.com
```

(The person must have already signed up once.) After that, log out and back in — a
**Platform** section appears in your sidebar with:

- **Organizations** — see every tenant on the platform; suspend or reactivate one.
- **Plans** — define pricing plans (name, price, limits).
- **Subscriptions** — record which plan/status each organization is on. (This is
  bookkeeping only — it does not itself charge a credit card; see Section 9 for real
  payment collection.)

---

## 7. Tour of every module

### Dashboard

Your home screen: today's revenue, room occupancy, pending payments, low-stock warnings,
and recent activity, all in one glance.

### Hotel PMS (property management)

- **Room Types / Rooms** — the categories you rent out (e.g. "Deluxe") and the physical
  rooms in each category.
- **Reservations** — create a booking, check the guest in on arrival, check them out on
  departure, or cancel. The "New Reservation" screen has a microphone button that can
  fill in dates and guest counts from your voice (best supported in Chrome).
- **Guests** — a directory of everyone who's stayed, with loyalty points and an optional
  blacklist flag.
- **Housekeeping / Maintenance** — task lists that fill in automatically (checking a
  guest out creates a cleaning task).
- **Rates** — set a different price for specific dates (e.g. a holiday surcharge).

Checking a guest out automatically creates an **Invoice**. Open the reservation to record
how they paid (cash, card, bank transfer), or send them an online payment link once
Stripe/Razorpay are connected (Section 9).

### Restaurant POS (point of sale)

- **Billing** — the fast counter billing screen, and it **keeps working without
  internet**:
  - Type an item's **short code** (e.g. `PBM`) or name and press **Enter** to add it; tap
    items by category; items with sizes or add-ons open a picker.
  - Choose Dine-in (with table) / Takeaway / Delivery, an optional customer phone and a
    discount in ₹ or %. Restaurants with tables start on the **floor view**: tap a table
    to open its order; free tables are plain, running ones orange, ones whose bill was
    printed green.
  - The three buttons at the bottom of the bill:
    - **KOT (F8)** — sends the items to the kitchen; the order **stays open** on its table
      (or as a token), so you can keep adding items and sending KOTs.
    - **Print bill** — prints the bill for the guest to check ("not paid", no bill
      number); the order still stays open.
    - **Settle (F9)** — opens the payment window: Cash (enter cash received to see the
      change), UPI, Card or **Split** (several methods). Only **Settle** / **Settle &
      Print (Enter)** there issues the numbered bill and closes the order — nothing closes
      an order by accident.
  - **First time on each counter (needs internet once):** open Billing and click
    **Register this counter**. Each counter gets its own bill series (`C1/26-27/00001`,
    `C2/…`; a new series each financial year), so two counters never print the same
    number, even offline.
  - **Offline:** keep the Billing page open, or reopen it (it loads from the browser's
    cache). The badge shows **Offline**; bills are saved on that device and marked
    **Pending**. When the connection returns they sync automatically (or press **Sync
    now**), and stock, Finance and CRM update just like any other sale, dated when the
    bill was made. Don't clear the browser data of a counter while bills are pending.
  - A bill the server refuses (e.g. its totals don't add up) is marked **Rejected** with
    the reason and kept for review; it is never deleted.
  - **Split payment:** one bill paid several ways (e.g. ₹300 cash + the rest by UPI).
    In the Settle window choose **Split** and enter the amounts; it settles only when the
    payments add up to the total.
  - **Split bill:** one order, several bills (friends paying separately). Click **Split
    bill**, choose 2–6 bills and move items (or single units — 4 chai can be 2 + 2) to
    each bill, and pick each bill's payment. Each bill gets its own number; a ₹ discount
    is shared in proportion, a % discount applies to every bill.
  - **Cancel a bill** (owners, admins and managers only; works offline): **Cancel** next to
    the bill in Recent bills, pick or type a reason. The bill is not deleted — GST rules
    require it to stay in the series — it is marked CANCELLED, reprints show
    "CANCELLED", and once synced the ingredients go back into stock, the sale is reversed
    in Finance and the customer's loyalty points are taken back. Bills from a closed day
    can't be cancelled.
  - **Day-end close** (each counter, at the end of the shift; works offline): enter the
    opening cash float and the cash counted in the drawer. The slip shows bills,
    cancellations, sales, GST, Cash/UPI/Card totals, the expected cash and whether the
    drawer is short or in excess; add a note to explain a difference. It prints and syncs
    like a bill.
  - **KOT (kitchen / bar tickets):**
    - Set up once in **POS → Menu → KOT stations**: e.g. "Kitchen" and "Bar", each with
      its network printer (printers are added in **Integrations → Printers**). Then pick
      each category's station (e.g. Drinks → Bar) with the "KOT" selector next to the
      category name; a single item can override it in its Billing options.
    - **KOT (F8)** sends the order to the kitchen and parks it as a **running
      order** (shown as "Table T4" or "Token 2" above the menu). Tap it later to add
      items; the next KOT prints **only the new items**, and items you reduce or remove
      print as **CANCEL** lines so the kitchen doesn't cook them. **Discard order** sends
      a CANCEL for everything already sent.
    - When a bill is saved, any items not sent yet go to the kitchen automatically (turn
      off in **Printing**). Quick-service counters can skip Hold and just bill.
    - Each station's KOT goes to its own printer; KOT numbers restart at 1 every day.
    - **Several counters:** running tables are shared. A table put on hold at one counter
      shows as running on every counter's floor within about 10 seconds (or press **Sync
      now**), and any counter can add to it or settle it. Offline, a counter keeps working
      with what it last saw and catches up when back online; if two counters change the
      same open order, the latest change wins.
  - **Printing without dialogs, even offline:** run the small **print bridge** on each
    counter computer (see `tools/print-bridge/README.md`; needs Node.js) and set its
    address in **Billing → Printing** (default `http://127.0.0.1:9123`, click **Test
    bridge**). KOTs then print straight to the station printers and bills to the
    **Receipt** printer, with no print dialog and no internet needed. Without the bridge
    — or if a printer doesn't answer — the same slips open in the browser's print
    dialog instead, so nothing is lost.
- **Day-end** — the manager's report for any day: every counter's sales (net, GST,
  discounts, Cash/UPI/Card), each counter's cash count with its variance, and every
  bill cancelled that day with the reason and who cancelled it.
  - Menu changes reach a counter when it's online (**Refresh menu**, or on reopening).
    Offline, it bills at the prices it last downloaded.
- **Table setup** — add your tables (name and seats). Orders for a table are taken on
  **Billing** (floor view), not here.
- **Menu** — categories and items you sell, with prices. **Billing options** on each item
  sets its short code, GST rate (blank = the default rate in Admin → Settings), HSN/SAC,
  **variants** (e.g. Half 180 / Full 280) and which **add-on groups** apply. Add-on
  groups (e.g. "Extras": Extra butter +30, Cheese +40, choose up to 2) are created once
  in the Add-on groups section and reused across items.
- **Orders** — start a new order, add items, optionally apply a CRM coupon code, and take
  payment (splitting across multiple payment methods is supported). Marking an order
  fully paid automatically: removes the right amount of ingredients from Inventory
  (if a recipe is set up), records the sale in Finance, and updates the customer's CRM
  profile.
- **Kitchen** — the kitchen display: every KOT sent from any counter appears as a ticket
  (KOT number, table or token, items, cancellations struck through, minutes waiting —
  red after 15). Filter by station (Kitchen / Bar), tap **Start → Ready → Served**. The
  screen refreshes by itself every few seconds. KOTs made while a counter is offline
  arrive when it reconnects.
- Every order has **Print Bill** / **Print KOT** buttons that send to a configured
  network printer (Section 7's Integrations module).

### Inventory ERP

- **Items / Categories / Warehouses / Suppliers** — your raw materials and stock
  locations.
- **Purchase Orders** — order stock from a supplier, then **Receive** it (recording batch
  number, cost, and expiry date) to add it to your shelves.
- **Transfers** — move stock between two warehouses.
- **Adjustments** — record wastage, damage, expiry, or a manual stock correction.
- **Recipes** — tell the system how much of each ingredient a menu item uses; this is
  what powers automatic stock deduction when POS sells that item.
- **Valuation** — the total money-value of everything currently in stock.

### Finance

A real, always-accurate set of accounting books that keeps itself up to date — you
generally only touch this to record something the system couldn't see on its own
(like an expense).

- **Chart of Accounts** — the built-in categories (Cash, Bank, Room Revenue, Tax
  Payable, …) plus any you add.
- **Journal / Ledger** — every transaction ever recorded, and a running balance per
  account.
- **Cash Book / Bank Accounts** — a filtered view for just cash, or just one bank
  account.
- **Expenses** — log a bill or purchase; it updates the books automatically.
- **Credit Notes** — issue a refund against an invoice or a POS order.
- **Tax Rates** and **Reports → P&L / GST** — for statutory/tax reporting.

### CRM (customers)

- **Customers** — one record per phone number, automatically built up from both hotel
  checkouts and restaurant sales, tracking loyalty points, total spend, and visit count.
- **Membership Tiers** — customers are automatically promoted as their points grow.
- **Coupons** — create a discount code and redeem it at POS checkout.
- **Campaigns** — send a message to a group of customers (everyone, this month's
  birthdays, an anniversary list, or a specific tier) over SMS, WhatsApp, or email.
  Until you connect a real provider (Section 9), sending is _simulated_ — it's logged
  as sent but doesn't actually leave the building, so you can safely try it out.
- **Notification Log** — a record of every message attempt and its status.

### Reports

Cross-cutting reports, each with a date-range picker and a "Download CSV" button: Hotel
(occupancy %, average room rate, revenue per room), Restaurant (best-selling categories,
average order size, busiest hours), Inventory (stock value, movement, top-consumed
items), Financial/Tax (profit & loss, GST), Employees (who's on the team and how active
they've been), Customers (loyalty tiers, top spenders).

### Admin

- **Members** — invite people, change roles, remove access.
- **Audit Logs** — a searchable history of who did what and when.
- **API Keys** — generate a secret key so an external script or device can talk to this
  app's API. The full key is only ever shown once — copy it immediately.
- **Notifications** — an in-app "needs attention" list (e.g. low stock, overdue
  invoices).
- **Settings** — your organization's name, timezone, and currency.

### Integrations

This is the "connect the outside world" module. Every card here tells you plainly
whether it's live or still waiting on credentials.

- **Payments** — generate an online payment link for an invoice (Stripe or Razorpay);
  it updates to "paid" by itself once the guest actually pays.
- **WhatsApp & Email** — shows whether real message delivery is on, or CRM is still
  using the safe simulated mode.
- **Accounting Export** — download a Tally-compatible file of your books for any date
  range. (Zoho Books support is listed as "not yet connected" — it needs a developer
  account with Zoho.)
- **Printers** — register a network printer's IP address so POS can print bills/KOTs.
- **Channel Manager** — connects your rooms to booking sites (MakeMyTrip, Goibibo,
  Booking.com, Agoda…) **through Aiosell**, a channel manager. Bookings from any site
  land in Reservations automatically and block the room everywhere else; bookings you
  make here update every site. Setup is in
  [§9 → Aiosell channel manager](#aiosell-channel-manager-otas). Connecting a booking
  site _directly_ (without Aiosell) still needs a partnership with that company and
  shows "requires partner credentials." There's also a "Manual" channel type for a hotel
  not using any OTA yet.
- **IoT & Devices** — a generic inbox for events from hardware like a biometric door
  lock, if that hardware is set up to send them here.

### AI

- **Chat** — ask plain-English questions about your business ("how's occupancy this
  week?"); answers are based on your organization's real numbers, not generic guesses.
  Works immediately in a simple template mode; connecting a real AI key (Section 9)
  makes it properly conversational. Has a voice-input button too.
- **Revenue Forecast** / **Demand Forecast** — a prediction of the next several days'
  revenue/occupancy based on your own history. This is plain statistics, not an external
  service — always available, no setup needed.
- **Inventory Forecast** — predicts which items will run out soonest, so you can reorder
  in time.
- **AI Report Narrative** — turns a date range's numbers into a short written summary,
  clearly labeled as either AI-generated or the built-in numbers-only version.

---

## 8. Common day-to-day workflows

**Book and check out a hotel guest, start to finish:**
Hotel PMS → Reservations → New Reservation → (later) Check In → (on departure) Check Out
→ this creates an Invoice → open it → Record Payment (or send an online payment link).

**Sell food and watch everything else update on its own:**
Restaurant POS → New Order → add items → (optional) apply a coupon → Record full Payment
→ check Inventory (stock went down), Finance (a new ledger entry appeared), and CRM (the
customer's profile updated, if their phone number was captured).

**Restock the kitchen/store:**
Inventory → Purchase Orders → New → fill in supplier and items → save → open it → Receive
(enter batch number, cost, expiry) → stock levels and average cost update.

**Log a business expense:**
Finance → Expenses → New Expense → choose a category and how it was paid → done, the
books update automatically.

**Send a birthday promotion:**
CRM → Campaigns → New Campaign → audience "Birthday this month" → Send.

**Export your accounting data to Tally:**
Integrations → Accounting Export → choose a date range → Export Tally XML.

---

## 9. Enabling optional integrations

None of these are required to use the platform. Each one only unlocks a specific feature
that inherently needs to talk to an outside service — everything else works with zero
setup. Add a value to `.env`, restart the app (`npm run dev` again), and that feature
turns on automatically.

| To unlock…                                          | …add these to `.env`                                                                | …get them from                                           |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Guests paying invoices online by card               | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`                                        | [dashboard.stripe.com](https://dashboard.stripe.com)     |
| Guests paying invoices online via UPI/cards (India) | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`                 | [dashboard.razorpay.com](https://dashboard.razorpay.com) |
| Real WhatsApp campaign delivery                     | `WHATSAPP_CLOUD_API_TOKEN`, `WHATSAPP_CLOUD_API_PHONE_NUMBER_ID`                    | Meta's WhatsApp Cloud API                                |
| Real email campaign delivery                        | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`                                               | [resend.com](https://resend.com)                         |
| A properly conversational AI chat and narrative     | `ANTHROPIC_API_KEY`                                                                 | [console.anthropic.com](https://console.anthropic.com)   |
| File/receipt uploads                                | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Any S3-compatible storage provider                       |

### Aiosell channel manager (OTAs)

Aiosell sits between this app and the booking sites (OTAs):

```
MakeMyTrip / Goibibo / Booking.com / Agoda  <-->  Aiosell  <-->  this app
```

- A booking, change or cancellation on any OTA → Aiosell → this app (instantly, via a
  webhook). It appears in **Hotel PMS → Reservations** with an **OTA** badge.
- Any booking, cancellation, check-out or no-show here → this app tells Aiosell how many
  rooms of that type are still free → Aiosell updates every OTA.
- Rate overrides you add in **PMS → Rates** are sent to Aiosell too.

Nothing goes in `.env` for this — everything is set up per hotel inside the app.

**One-time setup (owner/admin):**

1. **Get Aiosell partner access.** Aiosell first shares **sandbox API credentials**
   (username/password) for testing; the sandbox uses partner slug `sample-pms` and hotel
   code `SANDBOX-PMS` with room codes `executive`/`suite` and rate plans like
   `executive-d-ep`. You can watch your pushes arrive by logging in to the sandbox UI at
   live.aiosell.com (Aiosell gives you that login too). After testing, Aiosell adds this
   PMS as a partner and shares the **live** API credentials, your partner slug and the
   hotel's hotel code — enter those in step 3 (same screen, payloads don't change).
2. **In each OTA's extranet** (MakeMyTrip/Goibibo InGo-MMT, Booking.com, Agoda YCS…),
   select **Aiosell** as your channel manager and finish the connection Aiosell walks you
   through. Until this is done, that OTA won't send bookings.
3. **In this app**, go to **Integrations → Channels → Add channel → Aiosell (Channel
   Manager)**, then **Configure**. Enter the hotel code, partner slug, API username and
   password. Keep the base URL as `https://live.aiosell.com` unless Aiosell says
   otherwise.
4. Click **Generate webhook URL**, copy the URL it shows
   (`https://<your-app>/api/webhooks/aiosell/<long-secret>`), and give it to Aiosell as
   your reservation webhook. Treat it like a password: anyone with it could send fake
   bookings. To rotate it, generate a new one and send Aiosell the new URL.
5. Click **Test connection**. If it works, the message lists the hotel's room codes and
   rate plan codes exactly as Aiosell has them (e.g. `executive` with `executive-s-ep`,
   `executive-d-ep`).
6. **Map your room types.** In the **Room mapping** section on the same page, for every
   room type you sell online:
   - enter its **Aiosell room code** (e.g. `executive`);
   - click **Add rate plan** for each plan you sell on OTAs and enter its **rate plan
     code** (e.g. `executive-s-ep`, `executive-d-ep`, `executive-d-cp`) and an **add-on**.
     The OTA rate of a plan = the room type's rate for that night (rate override, else
     base rate) **+ add-on**. Use a negative add-on for a discount. Example with base
     rate 3000: single room-only `-300` → 2700, double room-only `0` → 3000, double with
     breakfast `400` → 3400. The preview next to each plan shows the result.

   Change the base rate or add a rate override and every plan moves with it. Room types
   without a room code are never sent to OTAs; a room code without rate plans sends
   availability only. An OTA booking for an unmapped room code is **not imported** —
   you'll get a notification "Unmapped Aiosell room code …". Fix the mapping, then ask
   Aiosell to resend the booking (or wait for the hourly reconcile). The plan a guest
   booked (e.g. with breakfast) is shown on the reservation.

7. Click **Push inventory now** and **Push rates now**. Every call
   is listed in the **Sync log** at the bottom of the page.

**Day to day:**

- **OTA bookings arrive without a room number.** Open the reservation and use **Assign
  room** before check-in (check-in needs a room).
- **"Needs attention"** (red badge, filterable in Reservations) means a human should look:
  the OTA sold a room you didn't have (overbooking — you'll also get an **URGENT**
  notification), the OTA changed/cancelled a booking after check-in, the guest is
  blacklisted, or the hourly reconcile found the booking differs from Aiosell. The
  reason is shown on the reservation.
- **Cancelling an OTA booking here does not cancel it on the OTA.** It frees the room on
  every site, but the guest's booking on the OTA stays — cancel it in that OTA's extranet
  too (Aiosell will then send the cancellation, which is ignored as already done).
- **No-shows:** on or after the arrival date, use **Mark no-show** on a confirmed
  reservation. For Booking.com, MakeMyTrip and Goibibo bookings this is also reported to
  the OTA through Aiosell (so you aren't charged commission).
- **Card details:** some OTAs (e.g. Booking.com) send the guest's card in encrypted form.
  This app never stores it — collect payment through the OTA's extranet.

**Scheduled jobs.** This app has no built-in scheduler, so two endpoints must be called
from outside (OS crontab, GitHub Actions, Vercel Cron…). Both use an API key from
**Admin → API Keys**, the same as the alerts endpoint:

```bash
# Nightly (e.g. 02:00): re-send inventory + rates for the next 365 days to Aiosell.
# Repairs anything a failed real-time update missed.
curl -X POST -H "Authorization: Bearer hrms_live_..." \
  https://<your-app>/api/v1/channel/aiosell/resync

# Hourly: fetch recent/upcoming bookings from Aiosell and import any the webhook missed;
# bookings that differ from Aiosell are flagged "Needs attention".
curl -X POST -H "Authorization: Bearer hrms_live_..." \
  https://<your-app>/api/v1/channel/aiosell/reconcile
```

Example crontab:

```
0 2 * * *  curl -fsS -X POST -H "Authorization: Bearer hrms_live_..." https://<your-app>/api/v1/channel/aiosell/resync
15 * * * * curl -fsS -X POST -H "Authorization: Bearer hrms_live_..." https://<your-app>/api/v1/channel/aiosell/reconcile
```

Optional hardening: set `AIOSELL_ALLOWED_IPS` in `.env` to Aiosell's outbound IPs
(comma-separated) to reject webhook calls from anywhere else.

Aiosell allows **40 API calls per minute per hotel**. Real-time updates, the nightly
resync and the hourly reconcile stay well under it; if it's ever exceeded, the app
waits and retries once, and the nightly resync repairs anything missed.

> **Before going live,** confirm with Aiosell: which credentials their webhook's
> `Authorization: Basic` header carries (so the app can verify it), their outbound IPs
> (for `AIOSELL_ALLOWED_IPS`), and whether a `success:false` reply makes them retry.
> These are marked `TODO(aiosell)` in the code.

---

## 10. Running checks (for developers)

Only relevant if you're editing the code, not just using the app:

```bash
npm run typecheck   # TypeScript type-checking
npm run lint         # Code style / correctness checks
npm test             # Full automated test suite
npm run test:e2e     # Browser end-to-end tests
npm run build        # Production build — also catches route errors
npm run db:studio    # Visual database browser
```

---

## 11. Troubleshooting / FAQ

**"Can't connect to the database" when starting the app.**
Make sure Docker Desktop is running and you started the containers:
`docker compose -f docker/docker-compose.yml up -d`. Check `DATABASE_URL` in `.env` uses
port `5433` (not the usual Postgres port 5432 — this app intentionally uses a different
port so it doesn't clash with any other Postgres already on your machine).

**I only see "Dashboard" in the sidebar, nothing else.**
Log out and back in — your session may be stale after a fresh setup.

**I can't reach `/admin/platform`.**
That's the separate, higher-level "platform admin" area — see Section 6. It's not part
of your organization's normal Admin module.

**A campaign, payment, or AI chat says "simulated" / "not configured" / gives a
template-only answer.**
That's expected and safe — it means the related external service (Section 9) hasn't
been connected yet. Nothing is broken; add the credentials when you're ready to go live.

**Do I need to know accounting to use Finance?**
No — for day-to-day use you just record expenses and check reports. The double-entry
bookkeeping happens automatically behind the scenes for every sale and payment.

**Can two different businesses use the same running app without seeing each other's
data?**
Yes — that's the whole point of "organizations" (Section 2). Data is completely
separated per organization; only a platform admin (Section 6) can see across all of them.
