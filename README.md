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
- `EMAIL_FROM`: verified sender, for example `BRITECH EDU RESOURCES <no-reply@yourdomain.example>`.
- `BRITECH_ADMIN_EMAIL`: the existing administrator email allowed to request administrator credentials.
- `APP_URL`: public application URL used in the email, for example `https://britech-edu-resources.vercel.app`.

The application never logs or stores the temporary password in plaintext. If the email variables are missing, the request is rejected rather than pretending that delivery succeeded. OAuth login remains available as an alternative.

## DeepSeek document generation

BRITECH uses DeepSeek through its OpenAI-compatible server API for generated preview documents, including schemes of work, lesson plans, lesson notes, and the other teacher-resource types in the dashboard. The key is read only by the server and is never exposed to the browser. Configure these server-only Vercel variables:

- `DEEPSEEK_API_KEY`: DeepSeek API key.
- `DEEPSEEK_BASE_URL`: normally `https://api.deepseek.com`.
- `DEEPSEEK_MODEL`: the selected model, such as `deepseek-flash` when supported by the account.

If the provider is unavailable or not configured, the dashboard shows a controlled generation error. Prompts instruct the model not to present uncertain curriculum details as official requirements; teachers should still verify generated strands, outcomes, and curriculum-design references before purchase.
