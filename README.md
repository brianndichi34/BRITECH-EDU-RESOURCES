# BRITECH EDU RESOURCES

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.

## Email login configuration

The teacher and administrator login dialog supports a 15-minute temporary password delivered through Resend. Configure these as server-only Vercel environment variables before using that flow:

- `RESEND_API_KEY`: Resend API key with permission to send from the configured domain.
- `EMAIL_FROM`: verified, named sender, for example `BRITECH EDU RESOURCES <notifications@yourdomain.example>`. The current production sender is `BRITECH EDU RESOURCES <notifications@briantech.aclclouds.online>`.
- `EMAIL_REPLY_TO` (optional): a real, monitored mailbox for replies, such as `support@yourdomain.example`.
- `BRITECH_ADMIN_EMAIL`: the existing administrator email allowed to request administrator credentials.
- `APP_URL`: public application URL used in the email, for example `https://britech-edu-resources.vercel.app`.

The application never logs or stores the temporary password in plaintext. If the email variables are missing, the request is rejected rather than pretending that delivery succeeded. OAuth login remains available as an alternative.

\n### Account phone numbers, password recovery and email inbox placement\n\nTeacher registration requires a Kenyan mobile number. Numbers are normalized to E.164 format (`+254...`) and uniquely indexed in the users table. Password recovery sends a one-time 48-character code that expires after 30 minutes; only a hash of the code is stored.\n\nApplication code cannot force Gmail, Outlook or other providers to place messages in the inbox. For reliable delivery, verify the exact sending domain used by `EMAIL_FROM` in Resend, publish the DNS records Resend provides (DKIM and SPF), and publish a DMARC TXT record for that same domain. Keep only one SPF record per hostname and merge authorized senders into it rather than creating duplicate SPF records. Start DMARC with a monitoring policy such as `p=none`, review aggregate reports, then tighten the policy after confirming legitimate senders pass alignment. Use a monitored `EMAIL_REPLY_TO` mailbox and keep the From domain consistent. Avoid `no-reply@` sender addresses for account messages. In Resend, turn off open and click tracking for the account-security sending domain. Add the exact SPF and DKIM records shown in Resend for `briantech.aclclouds.online`, then add a TXT record at `_dmarc` with a monitoring policy such as `v=DMARC1; p=none;`. Do not guess the SPF or DKIM values, and do not create duplicate SPF records. Resend's domain dashboard is authoritative for exact DNS record names and values. After publishing DNS, confirm the domain shows **Verified** in Resend and send a test message to Gmail; inspect its original headers for `SPF: PASS`, `DKIM: PASS`, and `DMARC: PASS`.\n\n## Free AI document generation

Document previews use a server-side automatic fallback chain. Add one or more provider API keys as Vercel Production environment variables; keys remain server-only:

- `GROQ_API_KEY` (Groq)
- `GEMINI_API_KEY` (Google Gemini)
- `CEREBRAS_API_KEY` (Cerebras)
- `SAMBANOVA_API_KEY` (SambaNova)
- `OPENROUTER_API_KEY` (OpenRouter)
- `HUGGINGFACE_API_KEY` (Hugging Face)

The generator tries configured providers in order and automatically moves to the next when a provider errors, times out, or returns an empty response. Provider free tiers and quotas are controlled by each provider and may change; at least one valid key is required. Optional model overrides: `GROQ_MODEL`, `GEMINI_MODEL`, `CEREBRAS_MODEL`, `SAMBANOVA_MODEL`, `OPENROUTER_MODEL`, and `HUGGINGFACE_MODEL`.

Prompts instruct the model not to present uncertain curriculum details as official requirements. Teachers should verify generated strands, outcomes and curriculum references before purchase.

## M-Pesa Till payments and verified downloads

Paid downloads use a server-side Safaricom Daraja STK Push. The browser can generate and preview a document as a guest, but the Word/PDF/print download actions remain locked until the backend receives and validates a successful callback.

Configure these server-only Vercel environment variables:

- `MPESA_CONSUMER_KEY`
- `MPESA_CONSUMER_SECRET`
- `MPESA_PASSKEY`
- `MPESA_SHORTCODE` or `MPESA_TILL_NUMBER`
- `MPESA_CALLBACK_URL`, for example `https://britech-edu-resources.vercel.app/api/mpesa/callback`
- `MPESA_ENVIRONMENT`, set to `sandbox` for testing or `production` for a live Till/Buy Goods account

The callback endpoint is `POST /api/mpesa/callback`. A purchase is unlocked only after the checkout request, amount, receipt and phone number are checked. Duplicate successful callbacks are ignored safely. The protected route `GET /api/payments/download/:purchaseId` serves a document only for a verified purchase. Pricing is stored per document type in the PostgreSQL `pricing` table and is editable from the administrator dashboard; payment records expose pending, successful and failed states for operational review.
