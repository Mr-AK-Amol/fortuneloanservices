# Fortune Loan Services Website

Responsive multi-page website for Fortune Loan Services. The project uses HTML, CSS and JavaScript, with Vercel/Netlify serverless endpoints and a Google Apps Script integration for document/payment-proof workflows.

## Current application plans

- Free Application: ₹0 consultancy fee. Promo-code controls and payment QR are not available in this plan.
- Paid Application: ₹3,000 consultancy fee inclusive of GST.
- Paid promo code: `FLS` + current India date (`DDMMYYYY`) + `30`. A successfully verified code applies 30% off, making the payable amount ₹2,100. The offer is not displayed before successful validation.
- Payment Status is a customer-declared status and does not replace manual bank verification.

## Run locally

1. Extract the project folder.
2. Open the folder in VS Code.
3. Start a local static server (VS Code Live Server, or `python -m http.server 8000`).
4. Open `http://localhost:8000`.

## Main files

- `index.html`, `application.html`, `book-appointment.html`: primary pages and application/appointment UI.
- `style.css`: site styling and responsive layouts.
- `script.js`, `book-appointment.js`: browser-side behavior.
- `api/` and `netlify/functions/`: serverless handlers.
- `lib/promo.js`: shared promo validation logic.
- `Code.gs` and `apps-script/Index.html`: Google Apps Script upload/payment-proof workflow.
- `assets/`: images, logos and payment assets.

## Deployment configuration

- Configure `RESEND_API_KEY` in the hosting provider for email delivery.
- Deploy Google Apps Script separately and configure its Web App URL in `documents-upload.html` where required.
- Deploy the complete project folder; do not upload only selected HTML files.
- Review `AUDIT_REPORT_V10.txt` and the integration setup notes before production deployment.

## Important

Static validation does not verify live email delivery, UPI settlement, Google Drive permissions, WhatsApp sending or third-party service availability. Payment Status is not proof of receipt; verify actual bank credit before confirming payment.
