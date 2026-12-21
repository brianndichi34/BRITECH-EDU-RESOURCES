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

## Google sign-in configuration

"Continue with Google" uses server-side OAuth 2.0 / OpenID Connect (authorization code + PKCE). Create a **Web application** OAuth client in Google Cloud Console (APIs & Services → Credentials) with:

- Authorized JavaScript origin: `https://schemes.briantech.eu.cc`
- Authorized redirect URI: `https://schemes.briantech.eu.cc/api/auth/google/callback`
- For local development also add origin `http://localhost:3000` and redirect URI `http://localhost:3000/api/auth/google/callback` (adjust the port).

Then set these server-only Vercel environment variables (Production, and Preview/Development if wanted):

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `APP_URL=https://schemes.briantech.eu.cc` (canonical origin for the redirect URI)
- `GOOGLE_REDIRECT_URI` (optional exact override)

Until both Google variables are set, the login dialog shows "Google sign-in is being set up" and email sign-in keeps working. A verified Google email matching an existing account links to that account; a new Google teacher account is created automatically.

\n### Account phone numbers, password recovery and email inbox placement\n\nTeacher registration requires a Kenyan mobile number. Numbers are normalized to E.164 format (`+254...`) and uniquely indexed in the users table. Password recovery sends a one-time 48-character code that expires after 30 minutes; only a hash of the code is stored.\n\nApplication code cannot force Gmail, Outlook or other providers to place messages in the inbox. For reliable delivery, verify the exact sending domain used by `EMAIL_FROM` in Resend, publish the DNS records Resend provides (DKIM and SPF), and publish a DMARC TXT record for that same domain. Keep only one SPF record per hostname and merge authorized senders into it rather than creating duplicate SPF records. Start DMARC with a monitoring policy such as `p=none`, review aggregate reports, then tighten the policy after confirming legitimate senders pass alignment. Use a monitored `EMAIL_REPLY_TO` mailbox and keep the From domain consistent. Avoid `no-reply@` sender addresses for account messages. In Resend, turn off open and click tracking for the account-security sending domain. Add the exact SPF and DKIM records shown in Resend for `briantech.aclclouds.online`, then add a TXT record at `_dmarc` with a monitoring policy such as `v=DMARC1; p=none;`. Do not guess the SPF or DKIM values, and do not create duplicate SPF records. Resend's domain dashboard is authoritative for exact DNS record names and values. After publishing DNS, confirm the domain shows **Verified** in Resend and send a test message to Gmail; inspect its original headers for `SPF: PASS`, `DKIM: PASS`, and `DMARC: PASS`.\n\n## Free AI document generation

Document previews use a server-side automatic fallback chain. Add one or more provider API keys as Vercel Production environment variables; keys remain server-only:

- `GROQ_API_KEY` (Groq)
- `GEMINI_API_KEY` (Google Gemini)
- `CEREBRAS_API_KEY` (Cerebras)
- `SAMBANOVA_API_KEY` (SambaNova)
- `OPENROUTER_API_KEY` (OpenRouter)
- `HUGGINGFACE_API_KEY` (Hugging Face)

The generator tries configured providers in order and automatically moves to the next when a provider errors, times out, or returns an empty response. Provider free tiers and quotas are controlled by each provider and may change; at least one valid key is required. Optional model overrides: `GROQ_MODEL`, `GEMINI_MODEL`, `CEREBRAS_MODEL`, `SAMBANOVA_MODEL`, `OPENROUTER_MODEL`, and `HUGGINGFACE_MODEL`.

### Automated document quality and generation workflow

Every generated resource passes through a BRITECH quality layer. It applies a 19-point generation standard: correct document identity; correct grade/subject context; measurable outcomes; accurate age-appropriate explanations; logical progression; learner-centred activities; teacher and learner actions; inquiry questions; competencies; relevant PCIs and values; Kenyan/local examples; inclusive adaptations; aligned formative assessment; observable evidence/rubrics; differentiated support and extension; misconceptions/safety; realistic timing; teacher reflection/follow-up; and clean editable formatting without fabricated official details.

A second generation pass is automatically requested when critical structure checks fail. The preview displays a quality score, individual checks and whether an automatic revision was attempted. These checks assess structure and completeness, not factual truth. Where an official curriculum outcome is supplied for the selected grade, learning area and sub-strand, the generator uses that outcome as the curriculum anchor and keeps teacher-written lesson focuses separate. It must not invent official outcomes, dates, textbook pages or quotations. Teachers can still review and edit the generated scheme before classroom use.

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


## Teacher workspace and curriculum updates (December 2026)

- Teachers can select multiple strands and sub-strands/topics, specify a final topic to cover, and generate several resource types in a sequential batch. Each preview is saved separately and each paid download remains an individual verified purchase.
- Schemes of Work require separate Teacher Remarks and Teacher Reflection fields/columns, with planning elements for lesson allocation, outcomes, inquiry questions, learning experiences, competencies, PCIs, values, resources and assessment evidence.
- Generated scheme previews include a completeness checklist. It checks for planning sections in the returned text; it is a prompt for teacher review, not a curriculum approval or factual verification.
- Signed-in teachers can save, list and delete their own cloud drafts through protected account-owned endpoints. Guest drafts and preferences remain on the current device. Draft content is not shared with other accounts.
- Teacher autosave and saved preferences include curriculum selection, selected strands/topics, final topic, school calendar, lesson allocation, resources, methodology, assessment approach, competencies, PCIs/values and document layout.
- The Official Resources dashboard links directly to KICD curriculum designs (including regular and SNE designs), KICD-approved/complementary materials, Kenya Education Cloud, KNEC, Ministry of Education and TSC. Official sources take precedence over generated examples.
- Payment status lookups require the unpredictable Daraja CheckoutRequestID in addition to the purchase ID. The public status response omits the payer phone, draft ID and checkout reference; do not remove this capability check.
- Administrators can search/filter payment history, export the filtered rows to CSV and pause new purchases for individual resource categories while retaining their prices and historical payments.

Curriculum references:
- KICD curriculum designs: https://kicd.ac.ke/cbc-materials/curriculum-designs/
- Kenya Education Cloud: https://kec.ac.ke/course/index.php
- KNEC: https://www.knec.ac.ke/

Teacher-generated resources remain editable planning aids. Verify the applicable grade/learning area, strands, sub-strands, specific learning outcomes, assessment requirements and school calendar against current official documents before classroom use.


### Grade 8 Mathematics — Integers scheme refinement

The scheme generator now includes the five KICD Grade 8 Mathematics outcomes for Strand 1.0 Numbers, Sub-strand 1.1 Integers. It keeps official outcomes distinct from lesson-sized success criteria and guides a six-lesson progression through identification, number-line representation, addition, subtraction, real-life application and reflection. The scheme prompt also applies 15 practical refinements covering curriculum mapping, sequencing, local examples, concrete number-line work, inclusion, misconceptions, assessment evidence, natural teacher language and separate post-lesson remarks/reflection fields. These refinements improve the planning instructions; generated resources remain editable and should be reviewed by the teacher.


## Reliable PDF downloads and email attachments

BRITECH now generates actual PDF files (PDF 1.4) rather than HTML content renamed with a Word `.doc` extension. The PDF export uses standard embedded-by-reference Helvetica fonts and does not require a third-party conversion API.

The PDF workflow includes these nine improvements:
1. Genuine `.pdf` file signatures and the `application/pdf` MIME type for downloads and email attachments.
2. A server-side download endpoint that only releases the file after the matching M-Pesa checkout reference is verified as successful.
3. Automatic PDF download after successful payment verification.
4. PDF document attachments in the purchase email when automatic document delivery is enabled.
5. A separate downloadable PDF payment receipt, with the same verified purchase details as the email receipt.
6. A branded BRITECH header, document title and grade/subject metadata.
7. A4 landscape layout for schemes and annual teaching plans; portrait layout for other resources.
8. Multi-page output with page numbering and safe, consistent PDF filenames.
9. Readable export of Markdown headings, paragraphs, lists and scheme table rows, with wrapping and page breaks.

The browser's text export remains an optional fallback. PDF is the primary supported document format. The PDF renderer uses standard fonts; characters outside the basic printable set are converted to safe readable substitutes. Very wide scheme tables are laid out as wrapped text rows to keep their content visible on mobile PDF readers.

### PDF downloads and email attachments

Paid teaching resources are exported as genuine PDF 1.4 files rather than HTML files renamed with a Word extension. The PDF exporter provides nine document-quality refinements:

1. Standard A4 page dimensions for broad compatibility with Android PDF readers, browsers and print services.
2. Landscape page layout for schemes of work and annual teaching plans.
3. Portrait layout for lesson plans, notes, records and payment receipts.
4. Wrapped long lines and conservative page breaks to reduce clipped or overflowing content.
5. Styled document titles and section headings.
6. Readable paragraph, list and Markdown table-row rendering.
7. BRITECH branding in the page header and page numbering in the footer.
8. Embedded PDF title, author, subject and creator metadata.
9. Sanitised, descriptive .pdf filenames.

The paid download endpoint checks the purchase and checkout request before returning PDF bytes. The browser downloads the file with the application/pdf MIME type; successful payment continues to trigger the automatic download flow. Purchase emails attach the verified receipt as PDF and, when the administrator has enabled document delivery, attach the purchased teaching resource as PDF too. The preview no longer offers a misleading TXT export as the main download option.

## Primary and Senior School reference books, pathways and automatic pages

Reference-book selection covers Pre-Primary, Primary, Junior and Senior School. The embedded catalogue lists KICD-approved KLB titles (Skillgrow PP1–PP2, Visionary Grades 1–6, Excelling Senior Grades 10–11, per the KLB 2026 price list); teachers can also add the exact title/edition their school uses, which is never labelled KICD-approved and never blocks generation (e.g. Grade 12). Confirm current approved editions via the [KICD approved course materials catalogue](https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/).

When a reference book is selected, the required page is auto-inserted from that book's table of contents (catalogue contents data where available, otherwise the contents the teacher pastes/uploads), matched to the selected strand/sub-strand/topic. It updates when the book, grade, pathway, learning area or topic changes; a manual edit is kept until the selection changes. Where no sourced page data exists the UI says so and manual entry remains — page numbers are never guessed.

Senior School requires a pathway (STEM, Social Sciences, or Arts and Sports Science); subject-combination eligibility is not validated. Term dates are optional and never block generation: one date derives the other from the teaching weeks. Manual strand/sub-strand selection always wins over automatic term coverage.
