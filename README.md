# PSAPE AI Tools

Two independent React, Tailwind and Base UI pilot apps in one private monorepo. No app switcher or shared login. Both use shared packages.

- `npm ci`
- `npm run dev:moev` for MoEV on port 5173.
- `npm run dev:moed` for MOED on port 5174.
- `npm run check` for type checking, tests and both production bundles.

Open chat for simulated replies and browser-local history, the full-screen workbook for synthetic aggregate data, Images for local sample previews, and Memory to enter, review and approve area-specific guidance. The pilot isn't deployed and has no live sign-in, model provider, source connection or real member records. Browser memory is local only.

Read the [app, workbook and memory specification](docs/workbooks-and-memory.md) before extending the pilot.

Read the [desktop shell and Images design notes](docs/desktop-and-images.md) for reference patterns and acceptance checks.
