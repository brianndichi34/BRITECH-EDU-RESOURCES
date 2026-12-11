# BRITECH EDU RESOURCES — implementation plan

## Product scope
Build a polished first release of a freemium Kenyan CBE teaching-resource workspace. The home experience is a guided generator: choose a curriculum section, grade/pathway, subject, document type and term details; preview a realistic generated document; edit or regenerate sections; then see a clear M-Pesa purchase handoff. The app is intentionally guest-first, with login/account access available as a secondary action.

## Implementation approach
- **Frontend:** React + TypeScript + Tailwind, with a calm editorial dashboard layout inspired by school planners: warm paper surfaces, ink navy text, emerald action color, and amber highlights for payment/status.
- **Curriculum model:** Explicit Primary, Junior and Senior structures with Senior pathway-aware subjects. Subject options are derived from level, grade and pathway in the UI so the form never shows invalid combinations.
- **Document engine:** A typed document catalog with 30 supported resource types, a focused advanced Schemes of Work form, and a deterministic preview generator that produces structured weeks, strands, outcomes, activities, assessment and reflection columns. The UI keeps generation actions ready for the AI/RAG service layer without fabricating official curriculum content.
- **Backend/data:** Extend Drizzle with curriculum resources, document drafts, pricing, purchases and provider settings. Add public read/query and guest draft-generation procedures; preserve Manus OAuth for optional registered accounts. M-Pesa and AI credentials remain server-only integration points and are represented in admin configuration rather than exposed to the browser.
- **Runtime:** Use the existing Express/tRPC server, managed database, `/api/health`, and `public/manus-routes.json`. Keep deployment configuration on the managed project and commit the working tree to `main`.

## Design
Three candidate directions: **Field Notes Atlas** (<0.10): tactile planner pages with strong ink typography; **Kitenge Signal** (<0.10): brighter geometric patterns and high-contrast cards; **Quiet Faculty Office** (<0.10): restrained monochrome admin UI with tiny status accents.

Chosen: **Field Notes Atlas**.

- **Design Movement:** Modern editorial school-planner interface with Kenyan field-note warmth.
- **Core Principles:** clear hierarchy, generous breathing room, purposeful color, and visible progress.
- **Color Philosophy:** deep ink/navy signals trust and focus; emerald is the ownable “ready to teach” action color; butter yellow marks human warmth and review; paper and sage neutrals keep dense tables comfortable.
- **Layout Paradigm:** a left rail and an offset two-column workspace; the generator is a vertical journey rather than a centered marketing grid.
- **Signature Elements:** numbered step rail, pill-shaped curriculum tags, and paper-like preview sheets with ruled table headers.
- **Interaction Philosophy:** every control explains its teaching purpose; selections update the next valid field immediately; generation feels like assembling a plan, not filling a generic form.
- **Animation:** subtle 150–220ms fades/slides for step changes, no decorative looping motion, and clear state transitions for generating/payment.
- **Typography System:** use a high-legibility sans stack for UI with a slightly characterful serif display treatment for page titles; dense tables use 12–13px text with strong line-height.
- **Brand Essence:** “The Kenyan teacher’s shortcut from curriculum to classroom-ready documents.” Personality: practical, encouraging, prepared.
- **Brand Voice:** direct, warm and locally aware. Examples: “Build a scheme that fits your term.” and “Preview first. Pay only when it is ready.”
- **Wordmark & Logo:** a compact open-book mark formed from two offset emerald strokes beside the BRITECH wordmark.
- **Signature Brand Color:** BRITECH emerald `#0f8b6d`.

## Project structure
- `client/src/pages/Home.tsx`: generator workspace, curriculum selectors, preview, and purchase handoff.
- `client/src/App.tsx`: route shell and auth-aware layout.
- `client/src/index.css`: Field Notes Atlas tokens, responsive layout, table and preview styling.
- `drizzle/schema.ts`: users plus document/catalog/payment/provider data model.
- `server/db.ts`: managed MySQL access with safe pool behavior and feature queries.
- `server/routers.ts`: public curriculum/document procedures and auth routes.
- `public/manus-routes.json`: route manifest for `/` and future app routes.
