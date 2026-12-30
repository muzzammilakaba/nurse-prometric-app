# NIGRUM

A shared Nigrum account opens a division-selection homepage. Nigrum Education
provides nursing exam preparation, including practice questions, timed exams,
and administrator-managed materials and questions.

## Division development status

The local development version includes a division homepage at `/divisions` and
separate dashboard URLs for Education, Agriculture, Recruitment, Housing, and
Stores. Existing Education users sign in with their existing accounts.
Agriculture supports buyer/supplier profile review, commodity listings,
procurement requests, supplier bids, eligibility matching, order-status and
user-entered shipment tracking, supplier-submitted commodity passports, and
administrator-recorded quality/compliance evidence references. Recruitment
supports candidate and employer profiles, verified job listings, applications,
an employer-managed pipeline, and interview scheduling. Housing supports
verified owner/agent profiles, property listings and passports, seeker inquiries,
assessment evidence records, and owner-managed inquiry responses. Stores
supports vendor and customer profiles, administrator vendor review, product
catalogues, inventory adjustments, customer orders, and vendor fulfilment
tracking. Store order placement is not payment: payment processing and vendor
settlement are not connected.
Source-approval submissions and OpenLeads campaigns are also disabled until
their governance and authorization workflows are complete.

Division access and Education APIs are checked on the server. Education requires
an active Education membership; Agriculture browse access is available to signed-in
users unless their Agriculture membership is inactive, while listings, RFQs, bids,
inventory, and orders are constrained by ownership and active buyer/supplier roles.
Buyer and supplier profiles must be administrator-verified before publishing RFQs,
listings, bids, or inventory records. Seller-entered prices and shipment events are
not independent market or carrier data. Inventory assessments store administrator-
recorded evidence references; they do not issue quality or export certificates.
External price feeds, buyer intelligence, and carrier integrations are not connected.
Division administration remains separately restricted.

Before deploying schema changes, back up and verify the **production** Render
database separately from any local database. A local question-bank export does
not back up the questions stored on Render.

## Stack

- Frontend: React + Vite
- Backend: Node.js + Express
- PDF parsing: pdf-parse
- File uploads: multer

## Features

- Upload PDF materials
- PostgreSQL persistence for users, materials, questions, sessions, and exam attempts
- Import existing JSON materials, questions, and exam attempts into PostgreSQL on first startup
- Extract complete four-option questions from PDFs with Gemini, classified into exactly the four Prometric categories without extra topic groups
- Retry AI question generation for a material without replacing saved drafts
- Show supporting source excerpts and mark AI questions for human review
- Add custom questions manually
- Edit saved manual questions from the administrator question list
- Practice quiz mode with instant scoring
- Dashboard study streaks, answer accuracy, daily goals, and achievement badges based on learner activity
- Motion-powered page, dashboard, and question feedback transitions with reduced-motion support
- Nursing learning-category progress grouped by AI-assigned Prometric category, with existing material/topic labels retained as a fallback
- Prometric-style timed mock exams with 150 randomly selected, non-repeating questions per attempt: 30 Nursing Fundamentals, 60 Adult Nursing, 45 Maternal-Child Nursing, and 15 Nursing Management and Leadership questions in 3 hours 15 minutes
- Exam question selection requires enough bank questions in every category and samples across all study materials, independent of the current material filter
- One-time $15 USD Paystack card checkout per Prometric examination attempt, verified server-side before a persistent, resumable attempt is unlocked
- Candidate payment history and administrator payment reporting, including currency-specific revenue totals
- Saved exam history with answer-by-answer review after refreshing the app
- Exam scoring and result validation performed by the backend
- Student registration and sign-in with hashed passwords and HTTP-only sessions
- Admin-only material upload, rename, deletion from the PDF list, and question-bank management
- Admin analytics for accounts, materials, questions, exam attempts, and average score
- Expandable structure for more materials and exam topics
- Agriculture business profiles with administrator verification, published commodity listings, buyer procurement requests, supplier bids, evidence-based eligibility matching, purchase-order and shipment-status tracking, supplier-submitted inventory passports, and recorded assessment evidence references
- Recruitment candidate profiles, employer verification, job drafts and publishing, applications, employer-owned applicant pipelines, candidate withdrawal, and interview scheduling
- Housing owner/agent verification, private-address-aware property listings, verified property passports, seeker inquiries, provider responses, and recorded inspection/ownership evidence references
- Stores vendor review, product catalogues, inventory adjustments, customer orders, and fulfilment status tracking; payments and settlement are not connected

## UI component workflow

The client uses Motion for React and the React Bits registry configured in `client/components.json`. From the `client` directory, add registry components with:

```powershell
npx shadcn@latest add @react-bits/Magnet-JS-CSS
```

The workspace also configures the shadcn MCP server in `.vscode/mcp.json`; VS Code may ask you to enable it. Motion and the Magnet interaction respect the user's reduced-motion preference.

## Run locally on Windows

### 1. Install PostgreSQL

1. Open the [official PostgreSQL Windows download page](https://www.postgresql.org/download/windows/) and choose the interactive installer. The download is provided by EDB, and includes PostgreSQL and pgAdmin, the graphical database manager.
2. Run the downloaded installer. Keep the default installation options and make sure **PostgreSQL Server** and **pgAdmin 4** are selected.
3. When asked, create a password for the PostgreSQL superuser named `postgres`. Choose a password you can enter again later; the app will need it. This is the database administrator password, not your NIGRUM sign-in password.
4. Keep the default port `5432` and finish installation. You can skip Stack Builder; it is not needed for this app.
5. Open **pgAdmin 4** from the Windows Start menu. The first time, pgAdmin may ask you to create a master password; this only protects saved connections inside pgAdmin. In the left **Browser** panel, expand **Servers**, then **PostgreSQL**. Enter the `postgres` password from the installer if asked.

### 2. Create the app database

In pgAdmin's left **Browser** panel:

1. Expand **Servers** → **PostgreSQL**.
2. Right-click **Databases** and choose **Create** → **Database...**
3. In **Database**, enter exactly `nurse_prometric`.
4. Leave **Owner** as `postgres`, then click **Save**.

The database is an empty place for the app's data. The app creates its own tables automatically the first time it starts.

### 3. Configure the app to connect

Open a terminal in the project folder, `C:\Users\HP\nurse-prometric-app`, and run:

```powershell
Copy-Item .env.example .env
```

Open the new `.env` file in VS Code. In it:

- Set `PGPASSWORD` to the password you created for the `postgres` user during installation. Do not include quotes.
- Keep `PGHOST=localhost`, `PGPORT=5432`, `PGDATABASE=nurse_prometric`, and `PGUSER=postgres` as they are.
- Change `SESSION_SECRET` to a random value at least 32 characters long. To generate one, run this in the project terminal and copy the output into `.env`:

  ```powershell
  node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
  ```

- Replace `ADMIN_EMAIL` and `ADMIN_PASSWORD` with the email and a unique password you will use to sign into the app's administrator account. The admin password must be 12 to 72 characters.
- To enable password recovery, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASSWORD`, and `PASSWORD_RESET_FROM` for an SMTP provider, and set
  `CLIENT_ORIGIN` to the exact public application origin. Port 465 uses TLS;
  other ports require STARTTLS. Production recovery requires an HTTPS origin.
  Until configured, recovery requests report that the service is unavailable.
  Recovery links expire after 30 minutes, are single-use, and revoke existing
  sessions. The request limiter is in-process; use a shared rate-limit store
  before running multiple server instances.
- To enable AI question generation, replace `GEMINI_API_KEY` with your own Gemini API key. You can leave it unchanged if you are not setting up AI yet.
- To enable exam purchases in development, add your own Paystack **test-mode** public key (`pk_test_...`) and secret key (`sk_test_...`) to `PAYSTACK_PUBLIC_KEY` and `PAYSTACK_SECRET_KEY`. Set `PAYSTACK_WEBHOOK_SECRET` to the same value as `PAYSTACK_SECRET_KEY`; Paystack signs webhook events with the API secret key. Keep all keys in `.env`, never in frontend code.
- For a production deployment, set `NODE_ENV=production`, use matching Paystack live keys, set `CLIENT_ORIGIN` to the application's public HTTPS origin, and set all three Paystack variables on the backend. The payment endpoints remain disabled if the production origin or key mode is invalid.
- The client uses `/api` for a same-origin production deployment. If the frontend and backend are hosted separately, set `VITE_API_BASE` in the client build environment to the backend's full `/api` URL; configure `CLIENT_ORIGIN` on the backend to the frontend's HTTPS origin.

Save `.env`. Do not share or commit it; it contains passwords and API keys.

### 4. Install and start the app

In the same project terminal, run:

```powershell
npm install
npm --prefix client install
npm run dev
```

Keep this terminal open while you use the app. Open [http://localhost:5173](http://localhost:5173) in your browser and sign in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` you configured above.

On first startup, the server connects to PostgreSQL, creates the app's tables, imports any legacy JSON data it finds, and creates the administrator account. If the server reports a database connection error, check that PostgreSQL is installed and running, that the database is named `nurse_prometric`, and that `PGPASSWORD` in `.env` matches the password created for the PostgreSQL `postgres` user.

Learners can create student accounts from the sign-in page. The admin account is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; student registration cannot grant administrator access.

PDF upload still works without the Gemini API key, but AI question extraction requires it. Add text-based PDFs; scanned/image-only PDFs need OCR before they can be used. The app processes extracted PDF pages in sequential batches and asks Gemini to extract complete four-option questions. It sends the rendered source page alongside its text so Gemini can use a visibly bolded, underlined, or highlighted option as answer-key evidence. Structured output restricts classification to the four Prometric categories and does not create subcategories or topic groups. Longer PDFs require multiple Gemini requests and may use more quota. Each completed batch is saved separately; invalid or unverified items are skipped and counted, and if a later batch fails, already saved questions remain. Retrying skips duplicate AI question text.

When a PDF has no explicit answer key or visible answer formatting, Gemini may determine the clinically best answer from nursing knowledge. Every generated question remains marked as an AI draft requiring administrator review, including its answer, explanation, category, and source wording. Each explanation should explain why the selected answer is appropriate, why each other option is incorrect, and the evidence basis. The application skips generated question stems and answer options that cannot be found in the extracted PDF text. Gemini is called from the backend using `GEMINI_API_KEY`; do not place the key in client code.

Admins can delete a PDF and its generated questions using the **Delete** button beside it in the Study materials list. Timed exams draw a randomized, category-balanced set from all study materials without repeating a question within the same attempt. Questions may appear again on later attempts.

The **UAE, Qatar, Saudi Arabia Prometric Mock Exam** costs **$15 USD per attempt**. Checkout redirects candidates to Paystack-hosted card checkout. The server verifies each transaction and creates a paid exam entitlement; an active exam and its answers are saved in PostgreSQL so refreshing the browser does not require another payment. Set up a Paystack webhook at `https://YOUR_PUBLIC_DOMAIN/api/payments/paystack/webhook` (use a public HTTPS URL in production; for local development use a tunnelling URL). In your Paystack dashboard, enable card payments and USD for your own merchant account.

Use Paystack test keys and test cards first. The app rejects live keys unless `NODE_ENV=production` and rejects test keys in production. Configure the webhook URL for both the test and live Paystack environments at `https://YOUR_PUBLIC_DOMAIN/api/payments/paystack/webhook`. Before launch, configure the verified business and settlement bank account in your own Paystack merchant dashboard, confirm that USD charging/settlement is enabled for that account, set the three Paystack environment variables in the production server, and validate successful, failed, abandoned, duplicate, and mismatched transactions; direct URL access; refresh/resume; ownership; payment history; and administrator reporting. Never add split payments, subaccounts, or third-party transfer details.

To update a manually entered question, open **Admin** → **Manage questions**, choose **Edit question**, revise the fields in the form on the Practice page, and select **Update question**.

AI-generated questions are drafts, not authoritative nursing guidance. Review every question, answer, explanation, and source excerpt against your trusted materials before using them for exam preparation.

## Backend API

- GET /api/health
- GET /api/auth/me
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/materials
- POST /api/materials/upload
- PUT /api/materials/:id
- DELETE /api/materials/:id
- POST /api/materials/:id/generate
- GET /api/questions
- POST /api/questions
- PUT /api/questions/:id
- DELETE /api/questions/:id
- GET /api/attempts
- POST /api/attempts
- POST /api/payments/initialize
- POST /api/payments/verify
- POST /api/payments/paystack/webhook (Paystack signature required)
- GET /api/payments
- GET /api/admin/payments (administrator only; supports `startDate`, `endDate`, and `status` filters)
- GET /api/exam-sessions/active
- PATCH /api/exam-sessions/:attemptId/answers
- POST /api/exam-sessions/:attemptId/complete
- GET /api/admin/stats (administrator only)

## Notes

- PDFs are stored in `server/uploads`; extracted text is stored in `server/data/material-text`.
- User, material, question, session, and exam-attempt records are stored in PostgreSQL.
- Legacy JSON files are retained as a backup after import; the import is recorded in the `app_migrations` table and will not run again automatically.
- Gemini model can be changed using `GEMINI_MODEL` in `.env`; the default is `gemini-3.5-flash-lite`.
- This is a local development setup. Before public deployment, add production HTTPS, CSRF protection, rate limiting, operational backups, and stricter upload/network controls.
