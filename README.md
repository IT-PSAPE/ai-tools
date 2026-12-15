# PSAPE AI Tools

Private pilot for the MoEV and MOED ministries. one React/Vite app, a shared component system and separate ministry workflows. This is a local preview, not a deployment or a data entry point for real member information.

## Run it

- Use Node 24 and npm.
- Run `npm ci`, then `npm run dev`.
- Run `npm run check` for strict TypeScript, tests and a production bundle.

| Workspace | What you can try |
| --- | --- |
| MoEV | Apply synthetic aggregate CSV, view group progression, complete a sample BB checklist with evidence, export a Word draft. |
| MOED | Compare two exam weeks from aggregate CSV, review/edit a report and export it; calculate attendance and assignment rates. |
| Both | Switch workspace, preview chat replies and separate draft guidance. MOED has different chat areas for exams and education. |

The UI clearly labels the local mock provider. No purchases, real Google Sheet connections, model calls or authentication have been set up. Chat/guidance is in memory only. The sample rubric is not an official BB rubric and the app does not issue official scores. Do not publicly deploy this preview or use identifiable data.

## Monorepo

- `apps/web`: product interface, CSV import and Word export.
- `packages/ui`: reusable panels, fields, buttons and status components.
- `packages/domain`: workspace data types, validations, aggregation and synthetic fixtures.
- `packages/ai`: provider interface, local preview and review rules. This is the seam for server-side provider selection, not a client-side API key.
- `docs/pilot.md`: transcript traceability, acceptance scope and release gates.

Start the next slice with adult staff access and real workspace membership checks, durable scoped storage, and anonymised data. Connect the approved Sheets feed read-only and keep MoEV on a validated Excel export until its workbook owner confirms the migration. Benchmark candidate providers before adding billable text or images. Keep official report/BB approval human-controlled.

## Interface

The preview opens on chat. The sidebar holds workspaces, tools and the current tab's chat history. The shell stays usable while a tool loads. See [interface notes](docs/interface.md) for references and architecture.
