# LabSync — Smart Campus Lab Inventory & "No-Dues" Clearance System

> A context-aware, verifiable digital workflow replacing manual paper hardware registers in engineering and science college laboratories.

---

## Chosen Vertical

**Campus (Campus Automation & Student Utilities)**

---

## Problem Identified

Engineering and science colleges still rely heavily on manual paper registers to lend lab hardware—such as microcontrollers, sensors, multimeters, actuators, and breadboard kits—for mini-projects, lab exams, and capstones. This manual process causes:

- **Lost & Unaccounted Components:** Paper logs are hard to audit, leading to missing or unreturned equipment at semester end.
- **Double-Bookings During Submission Weeks:** Students and lab assistants have no visibility into upcoming reservations or expected return dates, causing overbooking during peak project deadlines.
- **Wasted Student Trips:** Students visit the lab only to discover a required part is out of stock, without knowing which compatible alternative is available on the shelf.
- **Chaotic End-of-Semester "No-Dues" Clearance:** Lab assistants must manually flip through months of paper registers to verify whether a student still holds hardware or owes compensation for damaged items.

---

## Target Audience

- **Students:** Need real-time and future-projected stock visibility, deadline-aware reservations, compatible hardware alternatives when an item is unavailable, and instant verifiable No-Dues clearance.
- **Lab Assistants / Faculty In-Charge:** Need a prioritized approval queue, overdue tracking, structured return condition logging (Good vs. Damaged/Missing), account hold resolution, and instant No-Dues verification.

---

## Proposed Solution

**LabSync** digitizes the complete hardware lending lifecycle into a role-based web application with deterministic, domain-specific intelligence:

1. **Role-Based Portals:** Strict authentication routes students to the **Student Portal** and staff to the **Lab Admin Dashboard**, backed by `bcrypt` password hashing, `HttpOnly` JWT cookies, and server-side RBAC middleware.
2. **Smart Catalog with Date-Range Forecasting:** Students search components, specify a `Needed From` and `Return By` window, and reserve available units atomically inside database transactions.
3. **Rule-Based Component Substitution Engine:** Whenever requested stock is insufficient for the chosen dates, LabSync automatically suggests compatible in-stock alternatives based on category, operating voltage, and communication protocol, complete with hardware compatibility notes.
4. **Priority & Conflict Scoring:** Automatically flags high-urgency academic requests (e.g., Final Year Projects or Lab Exams) over general hobby requests when usable stock drops below 20%.
5. **Return Condition & Hold Management:** Lab Admins log returns as `Returned (Good)` or `Damaged/Missing` (which decrements usable stock and flags an unresolved hold on the student's account until settled).
6. **Automated Digital No-Dues Clearance:** Once a student has **zero active loans** and **zero unresolved damage flags**, LabSync generates a verifiable Digital No-Dues Certificate with a unique Reference ID, verifiable publicly via `/verify/[refId]`.

---

## Approach and Logic

LabSync relies on deterministic, explainable domain rules rather than opaque ML models so every stock calculation, recommendation, and priority flag is auditable and predictable:

### 1. Complete End-to-End Workflow
1. **Authentication & Role Routing:** Users sign in with college credentials (or use one-click Demo Student / Demo Lab Admin buttons) and receive a signed `HttpOnly` JWT cookie (`STUDENT` or `ADMIN`).
2. **Search & Date-Window Check:** A student searches the catalog and selects `quantity`, `purposeCategory`, `purposeDetail`, `neededFrom`, and `returnDate`.
3. **Forecasting & Substitution Decision:**
   - **Available:** The system executes an atomic transaction (`prisma.$transaction`) to verify no date-range overlap exceeds usable stock, reserves the quantity as `PENDING`, and computes its `priorityScore`.
   - **Insufficient:** The system returns a structured `409 Conflict` with the next expected restock date and top-ranked compatible alternatives from the **Substitution Engine**.
4. **Admin Triage, Approval & Issue:** The Lab Admin views pending requests sorted by priority score and urgency, approves (re-verifying stock atomically) or rejects with a reason, and marks approved requests as `ISSUED` upon physical handover.
5. **Return & Condition Check:** Upon return, the Lab Admin marks the loan `RETURNED_GOOD` or `RETURNED_DAMAGED`. Damaged/missing returns increment `damagedStock` and create an `UNRESOLVED` `DamageFlag` hold on the student. Admins can later resolve holds (`Replaced` / `Fine Paid`, optionally restoring stock).
6. **Automated No-Dues Clearance:** The No-Dues engine checks `activeLoans === 0 && unresolvedDamageFlags === 0`. When satisfied, it issues a `NoDuesCertificate` (e.g., `ND-2026-CS2026042-A1B2C3`) whose live validity is verified on `/verify/[refId]`.

### 2. Core Decision-Making Rules
- **Rule-Based Component Substitution Engine:**
  - Filters candidates that have sufficient projected stock across `[neededFrom, returnDate]`.
  - Deterministic scoring: **Category match (+50)**, **Voltage compatibility (+25 exact / +15 compatible range such as `3.3V-5V`)**, **Interface protocol match (+25 exact I2C/SPI/UART/Analog / +10 multi-protocol)**.
  - Surfaces critical hardware warnings (e.g., *"3.3V logic only — use a bidirectional level shifter with 5V boards"*).
- **Priority & Conflict Scoring (0–100):**
  - Purpose weight: `FINAL_YEAR_PROJECT` (50), `COURSE_LAB_EXAM` (45), `CAPSTONE_PROJECT` (35), `RESEARCH` (25), `HOBBY_CLUB` (10).
  - Deadline urgency: `neededFrom` within 48 hours (+25), within 5 days (+15), beyond 5 days (+5).
  - **Low-Stock Contention Trigger:** When fulfilling a request leaves usable stock below **20%**, academic/exam/FYP requests receive a +20 contention boost and trigger a `CRITICAL CONTENTION` badge highlighting lower-priority competing requests.
- **Overdue Risk & Stock Forecasting:**
  - `usableStock = totalStock - damagedStock`.
  - All `PENDING`, `APPROVED`, and `ISSUED` loans overlapping a day `d` reduce projected availability for `d`.
  - Any `ISSUED` item past its `returnDate` (`isOverdue = true`) remains counted as held across the entire future forecast horizon until physically returned, preventing phantom restock dates and double-bookings.

---

## Technology Stack

- **Frontend & Backend Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS + Lucide Icons
- **Database & ORM:** PostgreSQL (Neon / Supabase) + Prisma ORM
- **Authentication & Security:** `bcryptjs` password hashing, `jose` JWTs in `HttpOnly` cookies, Next.js RBAC middleware (`401`/`403` enforcement)
- **Validation:** Zod (shared client & server schemas)
- **Testing:** Vitest (unit & domain logic verification)
- **Deployment Target:** Vercel

---

## How It Works (Main Features & Usage)

### Student Portal (`/student`)
- **Live & Projected Catalog:** Search by component name, SKU, category, voltage, or interface; view live usable stock and a 14-day availability forecast.
- **Smart Request & Substitution:** Enter quantity, project purpose, and date window. If out of stock, pick a ranked compatible substitute in one click.
- **My Loans & Holds:** Track request status (`PENDING`, `APPROVED`, `ISSUED`, `RETURNED_GOOD`, `RETURNED_DAMAGED`), cancel pending requests, and view any account holds.
- **Digital No-Dues Card:** View real-time eligibility blockers or open/print the verified No-Dues Certificate with its Reference ID.

### Lab Admin Dashboard (`/admin`)
- **Priority Triage Queue:** Review pending requests ordered by priority score and deadline, with low-stock conflict alerts and one-click Approve / Reject / Issue actions.
- **Active Loans & Overdue Tracker:** Spot overdue items immediately and process structured Return Condition Checks (`Good` vs. `Damaged/Missing`).
- **Damage Hold Resolution:** Track unresolved student damage flags and clear them once replaced or paid.
- **Inventory Management:** Add new hardware components and adjust stock levels safely.

### Public / Faculty No-Dues Verifier (`/verify`)
- Enter any Reference ID (e.g., `ND-2026-...`) or open `/verify/[refId]` to verify live clearance status, student roll number, department, and verification timestamp.

---

## Deployment Instructions (Running Locally)

### Prerequisites
- Node.js 20+ and npm
- A PostgreSQL database URL (e.g., free tier on [Neon](https://neon.tech) or [Supabase](https://supabase.com))

### Setup Steps
1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd <repository-folder>
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and JWT secret:
   ```env
   DATABASE_URL="postgresql://user:password@host:5432/labsync?sslmode=require"
   JWT_SECRET="replace-with-a-secure-random-string"
   ```
4. **Push the Prisma schema and seed demo data (18 components + demo accounts):**
   ```bash
   npx prisma db push
   npx prisma db seed
   ```
5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) and use the one-click **Demo Student** or **Demo Lab Admin** login buttons.

### Running Tests & Checks
```bash
npm test        # Runs Vitest unit & domain logic tests
npm run lint    # Runs ESLint / TypeScript checks
npm run build   # Builds production bundle
```

---

## Assumptions and Limitations

- **Single-Campus Lab Scope:** Assumes a unified campus hardware inventory managed by lab admins rather than multi-campus warehouse transfers.
- **Deterministic Substitution Rules:** Component compatibility is computed strictly from structured metadata (`category`, `voltageRange`, `interfaceType`) curated in the catalog rather than unverified external datasheets.
- **Manual Physical Handover:** Issuing and returning hardware requires physical inspection and confirmation by a Lab Assistant in the dashboard (barcode/RFID hardware scanning is not integrated in this prototype).
- **Email/SMS Notifications:** Status updates and overdue warnings are surfaced directly inside the Student and Admin portals rather than via external SMTP/SMS gateways.
- **Demo Accounts:** One-click demo login buttons are intentionally enabled on the login screen for rapid hackathon evaluation.

---

## Live Application Link

> **[Pending Deployment]** — Live Vercel URL will be added here once the prototype build and deployment are complete.
