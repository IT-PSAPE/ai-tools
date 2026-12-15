# PSAPE AI Tools

Two independent React, Tailwind and Base UI pilot apps in one private monorepo. No app switcher or shared login. Both use shared packages.

- `npm ci`
- `npm run dev:moev` for MoEV on port 5173.
- `npm run dev:moed` for MOED on port 5174.
- `npm run check` for type checking, tests and both production bundles.

Open chat for simulated replies and browser-local history, the full-screen workbook for synthetic aggregate data, Images for local sample previews, and Memory to enter, review and approve area-specific guidance. Chat runs offline by default with a rule-based demo model that still calls the real tools. To use a live model, add `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL` to a git-ignored `.env.local`; the key stays on the dev server and never reaches the browser. The pilot isn't deployed and has no live sign-in, source connection or real member records. Browser memory is local only.

Read the [AI harness notes](docs/ai-harness.md) for how chat, tools, token limits and model setup work, and [AI UX patterns](docs/ai-ux-patterns.md) for the product research behind them.

Read the [app, workbook and memory specification](docs/workbooks-and-memory.md) before extending the pilot.

Read the [desktop shell and Images design notes](docs/desktop-and-images.md) for reference patterns and acceptance checks.
