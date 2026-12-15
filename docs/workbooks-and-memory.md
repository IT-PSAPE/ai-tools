# Two apps, workbook-first reporting and reviewed memory

## 1. App boundaries

| Detail | MoEV | MOED |
| --- | --- | --- |
| Build target | `apps/moev` | `apps/moed` |
| Entry & route | Independent Vite entry; chat first; no app switcher | Independent Vite entry; chat first; no app switcher |
| Sidebar | New chat, Images, Progression workbook, BB feedback, Settings | New chat, Images, Exam workbook, Education, Settings |
| Language | Lesson area | Exam and Education areas |
| Development | `npm run dev:moev` (5173) | `npm run dev:moed` (5174) |

Both consume composable Base UI/Tailwind parts, domain maths, the provider contract and shared pilot features from packages. Future apps get their own entry and approved capability set; do not put a cross-app selector into the shell. Deploy separately, ideally on different hosts. The pilot has no auth; production APIs must enforce membership by app and never accept an app identifier or approve action from the client as proof of access.

## 2. Workbook-first reporting

1. Open **Exam workbook** or **Progression workbook** directly from the sidebar. The grid fills the workspace beside the sidebar and provides cell editing and a formula bar. **Entries** contains aggregate inputs; **Summary** demonstrates formulas linked to Entries. Keeping the worksheet canvas makes keyboard/cell interaction familiar.
2. MOED Entries uses week (ISO date), participation mode, eligible, participated, graded and sum of graded scores on a 0–100 basis. MoEV Entries uses group, entered and progressed. The pilot is seeded with synthetic rows. An Excel export uses these app-owned templates.
3. Open **Analysis** when you need it: a right-side panel on desktop, a bottom sheet on mobile. It uses validated Entries edits directly. Duplicate week/mode, invalid dates, blank required counts or impossible numerators are flagged in Analysis and block export until corrected. MOED participation uses participated ÷ eligible; scores use sum ÷ graded. A missing mode or a zero denominator is visibly incomplete. MoEV uses progressed ÷ entered. Calculations stay deterministic; an LLM would only explain the verified results.
4. **Download Excel** writes both tabs and linked template formulas. Excel recalculates on open. The pilot does not round-trip arbitrary edits to Summary, VBA, pivots, external-workbook links or arbitrary uploaded .xlsx. The workbook state survives navigation in this session, not a reload.
5. Next data slice: connect an approved read-only reporting Sheet for MOED; prototype a column-mapping import for a redacted MoEV workbook. Capture a source snapshot/revision and time, diff incoming changes, validate rows, and leave writes to the source disabled unless approved. An authorised owner controls which columns/sheets can be read. Never feed the source file to the model.

### Package choice

- **[FortuneSheet](https://github.com/ruilisi/fortune-sheet)** (MIT): embedded workbook UI with cells, formula bar and sheets. Adopted for the pilot. Lazy load it on workbook navigation; its weight shouldn't delay chat.
- **[ExcelJS](https://github.com/exceljs/exceljs)**: creates our own formula-bearing .xlsx on demand; it is not the calculation engine. Do not promise general Excel fidelity before testing redacted real files.
- **[Univer](https://www.univer.ai/pricing/)**: strongest alternative if broader workbook compatibility or complex formulas are essential. The open core covers formulas and editing; its supported file conversion is a separate commercial component. Cross-workbook links are a different capability to formulas between tabs.
- **[Handsontable + HyperFormula](https://handsontable.com/docs/hyperformula/guide/licensing.html)**: suitable if the product should become a data grid with a separate engine. Verify licence eligibility and rich-workbook export separately before choosing it.

Acceptance gate for a live workbook: edit one real-shaped input, check the linked Summary cell recalculates, open Analysis and reconcile with the official report, then open the export in Excel and compare both formulas and displayed numbers. Test two weeks, missing rows, and changed headers. No paid licence or dataset connection without approval.

## 3. Guidance and memory

**Guidance** in the composer opens the full **Memory** screen in the current area. The main view is a scoped list. Add or review opens the editor in a dialog. If opened from Guidance, Return to conversation goes back to the same chat. Types: **Instruction**, **Rubric**, **Example**. MoEV starts with Lesson; MOED separates Exam and Education.

- **Save draft**: stores a title, scoped text and timestamp. A draft is never supplied as model context.
- **Approve for chat**: review the saved version first. Unsaved edits disable approval. Approved articles for the current area alone are selected for the prompt; another app/area doesn't get them. The composer lists what it would reference. Replies in the pilot are simulated.
- **Revise**: editing an approved entry saves a new Draft. The old version remains active until the revision is approved, then becomes Archived. Archived records are inspectable but excluded from new requests.
- **Storage**: the pilot uses app-specific browser local storage and persists across reload on that browser. This is not shared storage or a permission boundary. In production, persist immutable revisions and review events with author, reviewer, scope, timestamps, state and optional source. Gate approval on a server-validated reviewer role. Record reference revision IDs per response and keep per-chat history apart from shared memory. No invisible memory writes or model fine-tuning.

## 4. Images

**Images** is in both sidebars and accessible from chat. It supports a prompt, starter examples, square/portrait/landscape, a preview, reuse, an SVG download and recent previews for that session. The current artwork is a local sample for testing the flow, not AI-generated, and does not contact a provider.

Open decisions: exact official BB rubric, accepted MOED next-action examples and sign-off roles; whether to keep Google Sheets authoritative after connectivity; and which Excel features the actual source files use.
