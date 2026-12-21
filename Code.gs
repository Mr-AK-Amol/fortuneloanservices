// Fortune Loan Services - Google Apps Script
// Customer Documents and Payment Proof are stored in separate Drive folders.
const PARENT_FOLDER_ID = "1rW3giGG7r856ZPQW1sjLvoT3QrJXhu2V";
const QUICK_INQUIRY_PAYMENT_FOLDER_ID = "1n7b9a640YNhvnRQDMUSNG_s9AXoO-K7B";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const PAYMENT_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function testDriveFolderAccess() {
  return {
    customerDocuments: inspectFolder_(PARENT_FOLDER_ID, "Customer Documents"),
    paymentProof: inspectFolder_(QUICK_INQUIRY_PAYMENT_FOLDER_ID, "Payment Proof")
  };
}

function inspectFolder_(folderId, label) {
  try {
    const folder = DriveApp.getFolderById(folderId);
    return { ok: true, name: folder.getName(), id: folder.getId() };
  } catch (err) {
    return {
      ok: false,
      id: folderId,
      error: label + " folder cannot be opened by the account running this script. " +
        "Check that the ID is copied exactly and that this Apps Script account has Editor access. " +
        "Original error: " + String(err && err.message || err)
    };
  }
}

function getPaymentParentFolder_() {
  const result = inspectFolder_(QUICK_INQUIRY_PAYMENT_FOLDER_ID, "Payment Proof");
  if (!result.ok) throw new Error(result.error);
  return DriveApp.getFolderById(QUICK_INQUIRY_PAYMENT_FOLDER_ID);
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const template = HtmlService.createTemplateFromFile("Index");
  template.customerName = String(params.fullName || "").slice(0, 100);
  template.customerMobile = String(params.mobile || "").replace(/\D/g, "").slice(0, 10);
  template.paymentReference = String(params.reference || "").slice(0, 100);
  const requestedAmount = String(params.amount || "3000");
  template.paymentAmount = ["2100", "3000"].includes(requestedAmount) ? requestedAmount : "3000";
  const requestedMessageToken = String(params.messageToken || "");
  template.paymentMessageToken = /^[a-f0-9]{32}$/i.test(requestedMessageToken) ? requestedMessageToken : "";
  const requestedParentOrigin = String(params.parentOrigin || "");
  template.parentOrigin = isAllowedParentOrigin_(requestedParentOrigin) ? requestedParentOrigin : "";
  return template.evaluate()
    .setTitle("Fortune Loan Services | Submit Payment Proof")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function isAllowedParentOrigin_(origin) {
  return /^https:\/\/(?:www\.)?fortuneloan\.services$/.test(origin) ||
    origin === "https://meek-alpaca-89186c.netlify.app" ||
    /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
}

function uploadDocuments(payload) {
  validatePayload_(payload);
  const parent = DriveApp.getFolderById(PARENT_FOLDER_ID);
  const submittedAt = new Date();
  const reference = Utilities.getUuid().split("-")[0].toUpperCase();
  const applicant = safeName_(payload.fullName) || "Applicant";
  const folder = parent.createFolder(`${applicant} - ${payload.phone} - ${reference}`);
  folder.setDescription(["Fortune Loan Services document submission", `Reference: ${reference}`, `Applicant: ${payload.fullName}`, `Phone: ${payload.phone}`, `Category: ${payload.category}`, `Loan type: ${payload.loanType}`, `Submitted: ${submittedAt.toISOString()}`].join("\n"));
  try {
    payload.files.forEach(file => {
      const blob = Utilities.newBlob(Utilities.base64Decode(file.base64), file.mimeType, safeFileName_(file.name));
      folder.createFile(blob).setDescription(`Document: ${String(file.docName || "Supporting document").slice(0, 150)} | Submission: ${reference}`);
    });
    return { success: true, reference };
  } catch (error) {
    try { folder.setTrashed(true); } catch (ignored) {}
    throw new Error("Drive could not save the complete submission. Please retry or contact the office.");
  }
}

function savePaymentProof(payload) {
  if (!payload || typeof payload !== "object") throw new Error("Invalid payment proof submission.");
  const fullName = requiredText_(payload.fullName, 100, "customer name");
  const mobile = String(payload.mobile || "").trim();
  const utr = requiredText_(payload.utr, 80, "UTR number");
  const reference = requiredText_(payload.reference, 100, "payment reference");
  if (!/^\d{10}$/.test(mobile)) throw new Error("Invalid 10-digit mobile number.");
  if (!/^[A-Za-z0-9-]{8,80}$/.test(utr)) throw new Error("Enter a valid UTR / transaction reference.");
  const paymentAmount = String(payload.amount || "");
  if (!["2100", "3000"].includes(paymentAmount)) throw new Error("Payment amount must match the current Paid Application fee (₹3,000) or the verified 30% discounted fee (₹2,100).");
  const base64 = String(payload.fileBase64 || "");
  if (!base64 || base64.length > 7 * 1024 * 1024) throw new Error("Payment screenshot is missing or exceeds the 5 MB file limit.");
  const mime = String(payload.mimeType || "");
  if (!PAYMENT_MIME_TYPES.includes(mime)) throw new Error("Upload JPG, PNG, WEBP or PDF only.");
  const paddingBytes = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  const approximateBytes = Math.floor(base64.length * 3 / 4) - paddingBytes;
  if (approximateBytes < 1 || approximateBytes > 5 * 1024 * 1024) throw new Error("Payment screenshot must be 5 MB or smaller.");

  const savedFolderId = PropertiesService.getScriptProperties().getProperty("QI_FOLDER_" + reference);
  if (savedFolderId) {
    const savedFolder = DriveApp.getFolderById(savedFolderId);
    const savedDetails = savedFolder.getFilesByName("Payment Details.txt");
    if (savedDetails.hasNext()) {
      const detailsText = savedDetails.next().getBlob().getDataAsString();
      const savedUtrMatch = detailsText.match(/^UPI Transaction ID \/ UTR Number: (.+)$/m);
      if (savedUtrMatch) {
        return { success: true, reference, utr: savedUtrMatch[1], message: "Payment proof was already saved. Status: PENDING BANK VERIFICATION." };
      }
    }
  }

  const parent = getPaymentParentFolder_();
  const folderName = `${safeName_(fullName)} - ${mobile} - ${safeFileName_(reference)}`;
  const existing = parent.getFoldersByName(folderName);
  const folder = existing.hasNext() ? existing.next() : parent.createFolder(folderName);
  folder.setDescription(["Fortune Loan Services payment proof", `Customer: ${fullName}`, `Mobile: ${mobile}`, `Payment reference: ${reference}`, "Status: PENDING BANK VERIFICATION"].join("\n"));
  try {
    const fileName = safeFileName_(payload.fileName || "Payment-Screenshot");
    const oldFiles = folder.getFiles();
    while (oldFiles.hasNext()) {
      const oldFile = oldFiles.next();
      if (oldFile.getName() === "Payment Details.txt" ||
          String(oldFile.getDescription() || "").indexOf("Customer-submitted payment screenshot.") === 0) {
        oldFile.setTrashed(true);
      }
    }
    const blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, fileName);
    folder.createFile(blob).setDescription(`Customer-submitted payment screenshot. UTR: ${utr}. NOT BANK VERIFIED.`);
    const submittedAt = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss 'IST'");
    const details = [
      "FORTUNE LOAN SERVICES - PAYMENT DETAILS",
      `Full Name: ${fullName}`,
      `Contact Number: ${mobile}`,
      `Consultancy Fee Payment Submitted: ₹${Number(paymentAmount).toLocaleString("en-IN")} including GST`,
      `UPI Transaction ID / UTR Number: ${utr}`,
      `Payment Reference: ${reference}`,
      `Submission Date and Time: ${submittedAt}`,
      "Payment Status: PENDING BANK VERIFICATION",
      "Payment Verification Status: PENDING BANK VERIFICATION",
      "Note: This is customer-submitted payment proof only. Verify the actual credit in the bank account manually before confirming receipt."
    ].join("\n");
    folder.createFile("Payment Details.txt", details, MimeType.PLAIN_TEXT);
    PropertiesService.getScriptProperties().setProperty("QI_FOLDER_" + reference, folder.getId());
    return { success: true, reference, message: "Payment proof submitted successfully. Status: PENDING BANK VERIFICATION." };
  } catch (error) {
    throw new Error("Payment proof could not be completely saved. " + String(error && error.message || error));
  }
}

function saveQuickInquiryText_(p) {
  const reference = requiredText_(p.reference, 100, "payment reference");
  const applicationId = requiredText_(p.applicationId, 100, "application ID");
  const folderId = PropertiesService.getScriptProperties().getProperty("QI_FOLDER_" + reference);
  if (!folderId) throw new Error("Payment proof folder was not found. Please submit payment proof again.");
  const text = String(p.inquiryText || "").trim();
  if (!text || text.length > 20000) throw new Error("Inquiry details are missing or too long.");
  const folder = DriveApp.getFolderById(folderId);
  const inquiryFileName = "Quick Inquiry - " + safeFileName_(applicationId) + ".txt";
  const oldFiles = folder.getFilesByName(inquiryFileName);
  while (oldFiles.hasNext()) oldFiles.next().setTrashed(true);
  folder.createFile(inquiryFileName, text, MimeType.PLAIN_TEXT);
  return { success: true, reference, applicationId };
}

function doPost(e) {
  let result;
  const p = (e && e.parameter) || {};
  try {
    if (String(p.action || "") === "saveInquiry") result = saveQuickInquiryText_(p);
    else throw new Error("Unsupported request.");
  } catch (err) {
    result = { success: false, message: String(err && err.message || "Drive operation failed.") };
  }
  const response = JSON.stringify({ source: "fortune-drive-upload", action: String(p.action || ""), ...result }).replace(/</g, "\\u003c");
  const requestedOrigin = String(p.parentOrigin || "");
  const targetOrigin = isAllowedParentOrigin_(requestedOrigin) ? requestedOrigin : "null";
  return HtmlService.createHtmlOutput("<!doctype html><html><body><script>parent.postMessage(" + response + ", " + JSON.stringify(targetOrigin) + ");</script></body></html>")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function validatePayload_(payload) {
  if (!payload || typeof payload !== "object") throw new Error("Invalid submission.");
  const name = String(payload.fullName || "").trim();
  const phone = String(payload.phone || "").trim();
  const category = String(payload.category || "").trim();
  const loanType = String(payload.loanType || "").trim();
  if (!name || name.length > 100) throw new Error("Enter a valid full name.");
  if (!/^\d{10}$/.test(phone)) throw new Error("Enter a valid 10-digit mobile number.");
  if (!category || category.length > 80 || !loanType || loanType.length > 100) throw new Error("Choose applicant category and loan type.");
  if (!Array.isArray(payload.files) || payload.files.length < 1 || payload.files.length > 30) throw new Error("Select between 1 and 30 files.");
  let total = 0;
  payload.files.forEach(file => {
    if (!file || typeof file.base64 !== "string") throw new Error("A selected file could not be read.");
    if (!ALLOWED_MIME_TYPES.includes(String(file.mimeType || ""))) throw new Error("Only PDF, JPG, JPEG, and PNG files are accepted.");
    const bytes = Math.floor(file.base64.length * 3 / 4);
    if (bytes < 1 || bytes > MAX_FILE_BYTES) throw new Error("Each file must be no larger than 10 MB.");
    total += bytes;
    if (total > MAX_TOTAL_BYTES) throw new Error("Total submission size must be 15 MB or less.");
    if (String(file.name || "").length > 180) throw new Error("A filename is too long.");
  });
}

function requiredText_(value, max, label) {
  const text = String(value || "").trim();
  if (!text || text.length > max) throw new Error("Enter a valid " + label + ".");
  return text;
}

function safeName_(value) {
  return String(value || "").replace(/[\\/:*?"<>|#%{}~&]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Customer";
}

function safeFileName_(value) {
  return String(value || "document").replace(/[\\/:*?"<>|#%{}~&]/g, "_").trim().slice(0, 150) || "document";
}