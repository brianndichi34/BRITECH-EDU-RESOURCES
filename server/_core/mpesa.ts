import { getMpesaTestByCheckout, getPurchaseByCheckout, getPurchaseDownload, getPurchaseStatus, getPurchaseEmailDetails, getPurchaseEmailPreferences, markPurchaseEmailResult, updateMpesaTestResult, updatePurchaseFromCallback } from "../db";

function config() {
  // The production project uses DARAJA_* keys. Keep MPESA_* aliases for compatibility.
  const environment = (process.env.DARAJA_ENV ?? process.env.MPESA_ENVIRONMENT ?? "production").trim().toLowerCase();
  return {
    baseUrl: environment === "sandbox" ? "https://sandbox.safaricom.co.ke" : "https://api.safaricom.co.ke",
    consumerKey: (process.env.DARAJA_CONSUMER_KEY ?? process.env.MPESA_CONSUMER_KEY ?? "").trim(),
    consumerSecret: (process.env.DARAJA_CONSUMER_SECRET ?? process.env.MPESA_CONSUMER_SECRET ?? "").trim(),
    passkey: (process.env.DARAJA_PASSKEY ?? process.env.MPESA_PASSKEY ?? "").trim(),
    shortcode: (process.env.DARAJA_SHORTCODE ?? process.env.MPESA_SHORTCODE ?? process.env.MPESA_TILL_NUMBER ?? "").trim(),
    tillNumber: (process.env.MPESA_TILL_NUMBER ?? "").trim(),
    callbackUrl: (process.env.DARAJA_CALLBACK_URL ?? process.env.MPESA_CALLBACK_URL ?? "").trim(),
    transactionType: (process.env.DARAJA_TRANSACTION_TYPE ?? "CustomerBuyGoodsOnline").trim(),
  };
}

export function normalizeKenyanPhone(value: string) {
  const compact = value.replace(/[\s-]/g, "");
  if (/^07\d{8}$/.test(compact) || /^01\d{8}$/.test(compact)) return `254${compact.slice(1)}`;
  if (/^254[17]\d{8}$/.test(compact)) return compact;
  if (/^\+254[17]\d{8}$/.test(compact)) return compact.slice(1);
  throw new Error("Enter a valid Kenyan M-Pesa number.");
}

function timestamp() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? "";
  return `${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}${part("second")}`;
}

export function getMpesaConfigurationStatus() {
  const value = config();
  const callbackIsValid = /^https:\/\//i.test(value.callbackUrl);
  const isProduction = !value.baseUrl.includes("sandbox");
  const isBuyGoods = value.transactionType === "CustomerBuyGoodsOnline";
  const shortcodeIsValid = Boolean(value.shortcode) && !(isProduction && value.shortcode === "174379");
  const tillIsValid = !isProduction || !isBuyGoods || Boolean(value.tillNumber);
  return {
    configured: Boolean(value.consumerKey && value.consumerSecret && value.passkey && shortcodeIsValid && tillIsValid && callbackIsValid),
    callbackConfigured: callbackIsValid,
    environment: isProduction ? "production" : "sandbox",
    shortcodeConfigured: shortcodeIsValid,
    tillConfigured: tillIsValid,
  };
}

export function isMpesaConfigured() {
  return getMpesaConfigurationStatus().configured;
}

async function accessToken() {
  const value = config();
  if (!value.consumerKey || !value.consumerSecret) throw new Error("M-Pesa Daraja credentials are not configured.");
  const response = await fetch(`${value.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${Buffer.from(`${value.consumerKey}:${value.consumerSecret}`).toString("base64")}` } });
  if (!response.ok) throw new Error("Safaricom authentication failed.");
  const body = await response.json() as { access_token?: string };
  if (!body.access_token) throw new Error("Safaricom returned no access token.");
  return body.access_token;
}

export async function initiateTillStkPush(input: { purchaseId: number; amountKes: string; phoneNumber: string; accountReference?: string; transactionDesc?: string }) {
  const value = config();
  if (!isMpesaConfigured()) throw new Error("M-Pesa Till payment is not configured on the server.");
  const phoneNumber = normalizeKenyanPhone(input.phoneNumber);
  const amount = Number(input.amountKes);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new Error("The configured M-Pesa price must be a whole number of at least KSh 1. Update the document price in the administrator dashboard.");
  }
  const transactionTimestamp = timestamp();
  const token = await accessToken();
  const response = await fetch(`${value.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: value.shortcode,
      Password: Buffer.from(`${value.shortcode}${value.passkey}${transactionTimestamp}`).toString("base64"),
      Timestamp: transactionTimestamp,
      TransactionType: value.transactionType,
      Amount: amount,
      PartyA: phoneNumber,
      // For a production Buy Goods Till, Safaricom authenticates against the
      // head-office shortcode and routes the credit to the configured Till.
      // Sandbox and PayBill flows use the shortcode for PartyB.
      PartyB: value.transactionType === "CustomerBuyGoodsOnline" && !value.baseUrl.includes("sandbox") && value.tillNumber
        ? value.tillNumber
        : value.shortcode,
      PhoneNumber: phoneNumber,
      CallBackURL: value.callbackUrl,
      AccountReference: input.accountReference ?? `BRITECH-${input.purchaseId}`,
      TransactionDesc: input.transactionDesc ?? "BRITECH teaching document",
    }),
  });
  const body = await response.json().catch(() => ({})) as { ResponseCode?: string; ResponseDescription?: string; CheckoutRequestID?: string; MerchantRequestID?: string };
  if (!response.ok || body.ResponseCode !== "0" || !body.CheckoutRequestID) throw new Error(body.ResponseDescription || "Safaricom could not start the payment prompt.");
  return body;
}

/** Server-to-server STK Push Query: the callback body alone is forgeable
 *  (buyer knows checkout id, amount, phone), so success is only accepted
 *  when Safaricom itself confirms ResultCode 0 for this checkout. */
export async function queryStkPush(checkoutRequestId: string): Promise<"success" | "failed" | "pending"> {
  const value = config();
  if (!isMpesaConfigured()) return "pending";
  try {
    const ts = timestamp();
    const token = await accessToken();
    const response = await fetch(`${value.baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: value.shortcode,
        Password: Buffer.from(`${value.shortcode}${value.passkey}${ts}`).toString("base64"),
        Timestamp: ts,
        CheckoutRequestID: checkoutRequestId,
      }),
    });
    const body = await response.json().catch(() => ({})) as { ResultCode?: string | number; errorCode?: string };
    if (String(body.ResultCode) === "0") return "success";
    // 1032 cancelled, 1037 timeout, 2001 wrong PIN etc. are terminal;
    // processing/unknown errors stay pending for reconciliation.
    if (body.ResultCode !== undefined && body.ResultCode !== null && String(body.ResultCode) !== "") return "failed";
    return "pending";
  } catch { return "pending"; }
}

export async function handleMpesaCallback(payload: unknown) {
  const callback = (payload as { Body?: { stkCallback?: { CheckoutRequestID?: string; ResultCode?: number; CallbackMetadata?: { Item?: Array<{ Name?: string; Value?: string | number }> } } } })?.Body?.stkCallback;
  if (!callback?.CheckoutRequestID) return { accepted: false };
  const purchase = await getPurchaseByCheckout(callback.CheckoutRequestID);
  if (purchase) {
    if (purchase.status === "success") return { accepted: true, duplicate: true };
    if (callback.ResultCode !== 0) {
      const verified = await queryStkPush(callback.CheckoutRequestID);
      if (verified === "failed") {
        await updatePurchaseFromCallback({ checkoutRequestId: callback.CheckoutRequestID, status: "failed" });
        return { accepted: true, status: "failed" };
      }
      return { accepted: true, status: verified };
    }
    const items = callback.CallbackMetadata?.Item ?? [];
    const amount = Number(items.find(item => item.Name === "Amount")?.Value ?? 0);
    const receipt = String(items.find(item => item.Name === "MpesaReceiptNumber")?.Value ?? "");
    const phone = String(items.find(item => item.Name === "PhoneNumber")?.Value ?? "");
    const phoneMatches = !phone || String(purchase.phoneNumber).endsWith(phone.slice(-9));
    if (amount !== Math.round(Number(purchase.amountKes)) || !receipt || !phoneMatches) {
      // Unverified/mismatched metadata must not kill a genuine purchase.
      return { accepted: true, status: "pending" };
    }
    const verified = await queryStkPush(callback.CheckoutRequestID);
    if (verified !== "success") return { accepted: true, status: verified };
    const updatedPurchase = await updatePurchaseFromCallback({ checkoutRequestId: callback.CheckoutRequestID, status: "success", receipt });
    // Payment verification must remain successful even if the email provider is temporarily unavailable.
    if (updatedPurchase) {
      try {
        const details = await getPurchaseEmailDetails(updatedPurchase.id);
        const preferences = await getPurchaseEmailPreferences();
        if (!details?.customerEmail) throw new Error("No account email is available for this purchase.");
        const documentContent = (details.documentContent as { markdown?: string } | string | null);
        const markdown = typeof documentContent === "string" ? documentContent : documentContent?.markdown ?? "";
        const { parseOfficialKnecSelection } = await import("../../shared/knecPastPapers");
        const officialSel = parseOfficialKnecSelection(markdown);
        let documentPdfs: Array<{ filename: string; contentBase64: string }> | undefined;
        if (officialSel) {
          const { fetchOfficialKnecPdfs } = await import("./officialPaperPreview");
          const files = await fetchOfficialKnecPdfs(officialSel);
          documentPdfs = files.map(f => ({ filename: f.fileName, contentBase64: f.pdf.toString("base64") }));
        }
        const { sendPurchaseReceiptEmail } = await import("./emailAuth");
        await sendPurchaseReceiptEmail({
          to: String(details.customerEmail),
          customerName: String(details.customerName ?? "Teacher"),
          purchaseId: Number(details.id),
          amountKes: String(details.amountKes),
          mpesaReceipt: receipt,
          phoneNumber: String(details.phoneNumber),
          verifiedAt: details.verifiedAt as Date | string | null,
          documentTitle: String(details.documentTitle),
          grade: String(details.grade),
          subject: String(details.subject),
          documentContent: markdown,
          attachDocument: officialSel ? true : preferences.autoSendDocument,
          documentPdfs,
        });
        await markPurchaseEmailResult(Number(details.id), { receiptSent: true, documentSent: officialSel ? true : preferences.autoSendDocument });
      } catch (emailError) {
        const message = emailError instanceof Error ? emailError.message : "Email delivery failed.";
        await markPurchaseEmailResult(Number(updatedPurchase.id), { error: message }).catch(() => undefined);
      }
    }
    return { accepted: true, status: "success" };
  }

  // Live admin test payments are deliberately isolated from document purchases.
  const test = await getMpesaTestByCheckout(callback.CheckoutRequestID);
  if (!test) return { accepted: false };
  if (test.status === "success") return { accepted: true, duplicate: true, test: true };
  if (callback.ResultCode !== 0) {
    await updateMpesaTestResult({ checkoutRequestId: callback.CheckoutRequestID, status: "failed", resultDescription: "Safaricom reported that the test payment was not completed." });
    return { accepted: true, status: "failed", test: true };
  }
  const items = callback.CallbackMetadata?.Item ?? [];
  const amount = Number(items.find(item => item.Name === "Amount")?.Value ?? 0);
  const receipt = String(items.find(item => item.Name === "MpesaReceiptNumber")?.Value ?? "");
  const phone = String(items.find(item => item.Name === "PhoneNumber")?.Value ?? "");
  const phoneMatches = !phone || String(test.phoneNumber).endsWith(phone.slice(-9));
  if (amount !== Number(test.amountKes) || !receipt || !phoneMatches) {
    await updateMpesaTestResult({ checkoutRequestId: callback.CheckoutRequestID, status: "failed", resultDescription: "Callback verification failed: amount, phone number or receipt did not match the test request." });
    return { accepted: true, status: "failed", test: true };
  }
  await updateMpesaTestResult({ checkoutRequestId: callback.CheckoutRequestID, status: "success", receipt, resultDescription: "Safaricom callback verified. This was an administrator test payment; no document download was unlocked." });
  return { accepted: true, status: "success", test: true };
}

export async function getDownloadContent(purchaseId: number) {
  const result = await getPurchaseDownload(purchaseId);
  if (!result) return undefined;
  const raw = result.draft.content as { markdown?: string } | string;
  return {
    content: typeof raw === "string" ? raw : raw?.markdown ?? "",
    title: result.draft.title,
    documentType: result.draft.documentType,
    grade: result.draft.grade,
    subject: result.draft.subject,
  };
}
