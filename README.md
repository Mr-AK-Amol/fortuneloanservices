# Fortune Loan Services — React + TypeScript Migration

This project is the React-based migration of the supplied `fortuneloanservices-main(5).zip`.

## Stack
- React 19 + TypeScript
- Vite
- Tailwind CSS (preflight disabled to preserve the existing CSS reset/layout)
- Framer Motion (page entrance transition)
- React Router
- Node.js + Express API server

## Run locally
1. Install Node.js 20 or newer.
2. Open this folder in VS Code.
3. Run `npm install`.
4. In one terminal, run `npm run server` to start the API server at `http://localhost:3000`.
5. In a second terminal, run `npm run dev` for the frontend at `http://localhost:5173` (Vite proxies `/api` requests to Express).
6. Run `npm run build` to create the production build in `dist`.

## Existing website behavior preserved
- All 12 original HTML pages and original page markup/content are retained as page templates.
- Original stylesheet is retained at `public/style.css`; images and brand assets are in `public/assets`.
- Existing browser-side interactions are migrated into TypeScript lifecycle modules under `src/legacy/`.
- Existing Vercel/Netlify API handlers and `lib/promo.js` are retained.
- Existing Google Apps Script sources (`Code.gs` and `apps-script/Index.html`) are retained.
- Original application-plan and promo source files are retained without business-rule edits. **Source discrepancy to review:** the supplied README/AUDIT/API handler describe a ₹3,000 paid fee and ₹2,100 discounted fee, while `script.js` and `lib/promo.js` use ₹2,999 (with 30% discount calculations). The migration intentionally preserves these original values rather than silently reconciling them.

## Important integration setup
- Set `RESEND_API_KEY` in the hosting environment for email delivery.
- Deploy the Google Apps Script separately and retain its deployed Web App URL / Drive permissions.
- The website's `/api/send-email` and `/api/validate-promo` routes are exposed by the Express server and original serverless handlers.
- For Vercel deployment, retain the supplied `api/`, `lib/`, and `vercel.json` files. For Netlify, retain the supplied `netlify/` functions and `netlify.toml`.
- WhatsApp handoff remains click-to-send where the original flow requires the applicant to confirm Send in WhatsApp. A local build cannot verify live WhatsApp, Resend, Drive, payment settlement, or hosting credentials.

## Appointment booking
- The React appointment page is available at `/book-appointment`.
- Paid application plans (Professional, Premium, and Elite) pass the application ID and available customer details to the page through session storage. The ID is attached to the request without an editable Application ID field. Free Application and document upload flows are unchanged.
- The form validates contact details, Indian PIN codes, required fields, future appointment dates, 30-minute IST time preferences, authorization, and a minimum loan amount of ₹50,00,000. Consultation modes include phone, video, office visit, and customer location; a meeting address is requested only for the last option.
- Loan Category conditionally requests a Company Name for Salaried Person or a Business / Firm Name for other categories.
- Appointment requests use the existing `/api/send-email` integration. No appointment-specific backend or database was added. The confirmation prepares a WhatsApp message that the customer can open and send; it does not imply the appointment is confirmed or reserve a time slot.
- Live email delivery requires the existing email service and hosting credentials. WhatsApp requires the customer to tap Send.

## Migration implementation note
To honor the request to keep the current website exactly as-is, original HTML page content and CSS are retained as templates rendered inside React routes. Existing DOM-driven business flows are initialized through TypeScript lifecycle modules after each page mounts. The application shell, routing, page transitions, build configuration and API server are React/TypeScript/Node based. This is a compatibility-first migration; it avoids rewriting validated business rules or changing wording/layout during the framework move.
