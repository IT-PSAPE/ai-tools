# AI harness

This is the layer between the pilot UI and a language model. It lives in `packages/ai` (the harness, tools and providers) and `packages/server` (a small proxy that holds the API key). Nothing here contains a key, and the pilot still runs fully offline.

## How a chat reply works

1. The chat sends the question, the area (Lesson, Exam or Education) and recent turns to `createAssistant`.
2. `systemPrompt` builds a short system message: the app's persona, the area's rules, and the most relevant **approved** memory items, chosen within a token budget. Items that don't fit are listed by title only, and the model can fetch one with the `read_guidance` tool.
3. `runAgent` gives the model only the tools for that app and area, then loops: model → tool calls → compacted tool results → model, for at most 4 steps. The last step always runs without tools, so it ends with an answer.
4. Every figure comes from a tool. Tools run the maths in code (`packages/domain/src/analysis.ts`) and return small, labelled results; the model only explains them.
5. The reply comes back with its tool steps, any document drafts, the memory items it used and a token count, which the chat shows under the answer.

## Tools

| Tool | App and area | What it returns |
|---|---|---|
| `exam_comparison` | MOED, Exam | Latest two weeks by mode: participation rate, average score, changes in points, plain observations |
| `education_summary` | MOED, Education | Attendance and submission rates by week, with changes |
| `progression_summary` | MoEV, Lesson | Funnel totals by stage, step and overall conversion |
| `loss_reasons` | MoEV, Lesson | Reasons people were lost, by count, share and stage |
| `read_guidance` | Any, when memory exists | One approved memory item in full |
| `draft_document` | Any | A titled document with sections, which the chat offers as a Word download |

Every data tool labels its source. Today the exam and progression rows come from the workbook, and education, funnel and reasons use synthetic samples that say so.

## Keeping token use low

- **Pre-aggregated tools.** The model never sees raw rows, only totals and changes.
- **Compact results.** `compactResult` rounds numbers, drops empty values, caps lists and clips text. Each tool result has a token cap.
- **Cached calls.** An identical tool call in the same turn reuses the first result.
- **History budget.** `fitHistory` keeps the newest turns that fit the budget and replaces older ones with a one-line list of earlier questions.
- **Memory on demand.** Only the best-matching guidance goes inline; the rest is listed by title for `read_guidance`.
- **Scoped tools.** Each app and area sees only its own tools, so the tool list stays short.
- **Hard limits.** A step limit, a tool-calls-per-step limit, an output-token cap and a daily request limit on the server.
- **Code does the maths.** Lesson scoring has the model pick a level and quote the response. Code checks each quote really appears and computes the weighted score, so the model can't invent a total.

Default budgets are in `defaultBudget` in `packages/ai/src/harness.ts` (history 2,500, output 700, tool result 600 tokens).

## Connecting a model

The browser never holds a key. It calls `/api/model` on the same origin, and the server adds the key.

1. Create `.env.local` in the repo root (it's ignored by git):

   ```
   AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
   AI_API_KEY=your-key
   AI_MODEL=gemini-2.5-flash-lite
   ```

2. Run `npm run dev:moev` or `npm run dev:moed`. Settings → Account shows the model, and chat switches from "Offline demo" to the live model.

Any OpenAI-compatible endpoint works: Gemini, OpenRouter, OpenAI, or a local Ollama server (`AI_BASE_URL=http://localhost:11434/v1`, no key). `providerPresets` in `packages/ai/src/providers/openai-compatible.ts` lists starting points; check current model names and prices before choosing.

Optional server settings: `AI_MAX_OUTPUT_TOKENS` (default 800), `AI_DAILY_REQUEST_LIMIT` per app (default 300) and `AI_ALLOWED_APPS` (default `moev,moed`).

In production, mount `createModelHandler` from `packages/server` behind the ministry's sign-in. The handler has no authentication of its own.

## Features in the UI

- **Chat actions.** Each chat has a menu to rename, pin, move to a project, archive or delete (with confirmation). The sidebar shows Pinned, Projects, Your chats and an Archived toggle.
- **Visible tool steps.** "Used exam comparison" sits under each reply and opens to show the steps.
- **Feedback becomes memory.** "Good example" and "Correct it" save a **draft** Example in Memory for a lead to approve. Nothing reaches the model until it is approved.
- **AI lesson scoring.** BB feedback has "Suggest scores with AI". It fills levels and quotes, leaves any quote it couldn't find blank, and shows a weighted draft score out of 100. A reviewer confirms every score.
- **Word drafts.** Documents are built in the browser with `docx`, so no server is needed for them.

The patterns these follow, with sources, are in [AI UX patterns](ai-ux-patterns.md).

## Open decisions

- Which model and provider, and the monthly budget.
- An image generation provider and quota. Images still makes local previews only.
- The official BB rubric, its criteria and weights. `pilotRubric` is a placeholder.
- The progression funnel's stage names and where reasons and education data come from (sheet import, Google Sheets or a form).
- Sign-in, hosting and who can read whose chats. Chats, projects and memory are stored in the browser today.
