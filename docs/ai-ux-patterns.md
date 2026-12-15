# UX patterns from frontier AI products, for the MoEV and MOED base

Research date: 15 Dec 2026. Every source below is a page I opened. The help.openai.com article pages returned errors from their site, so the ChatGPT facts come from openai.com posts, the help-lb.openai.com mirror, and one press article (marked). Anything I could not confirm is marked **unverified**.

---

## 1. Chat organisation (pin, rename, archive, delete, search)

| Product | What it does | Source |
|---|---|---|
| ChatGPT | You hover a sidebar row and open the "…" menu to Archive or Delete. Delete asks for confirmation and Archive does not. Archived chats live in Settings > Data controls > Archived chats, where you can unarchive or delete them. Bulk "archive all" and "delete all" are there too. A deleted chat cannot be restored. | https://help-lb.openai.com/en/articles/8809935-how-to-delete-and-archive-chats-in-chatgpt |
| ChatGPT | Pin is in the same "…" menu on the row (long-press on mobile). Pinned chats sit at the top of the list, with a limit of 3 (Dec 2025, press report). | https://www.techradar.com/ai-platforms-assistants/chatgpt/pinned-chats-in-chatgpt-are-here-and-so-is-a-mildly-annoying-restriction |
| Claude | You hover a row and click "⋮" for Rename or Delete. Delete asks a second time. The Recents page has a multi-select mode ("Select", tick rows, Delete). | https://support.claude.com/en/articles/8230524-delete-or-rename-a-conversation |
| Claude (new look) | The sidebar has a **Pinned** section (pin from the "···" menu), user-made **Sections** for grouping chats and projects, Recents with a "last week / all time" filter, a Library of chats and artifacts, and **Search** at the bottom of the sidebar, also on Cmd/Ctrl+K. | https://support.claude.com/en/articles/18694317-get-started-with-the-new-look-in-claude |

**For this tool:** Put a single "⋯" menu on hover of each rail row with Pin, Rename, Move to project, Archive and Delete. Delete gets a confirm dialog and Archive does not. Add a Pinned group at the top of the rail, an Archived view under Settings, and Cmd+K search over chat titles. All of this is cheap to build: it is UI plus a few columns (`pinned_at`, `archived_at`, `project_id`).

## 2. Projects

| Product | What it holds | Memory scope | Source |
|---|---|---|---|
| Claude | Each project has knowledge files, instructions that apply to every chat in it, its chats, and its own memory. When knowledge gets close to the context limit, the project switches to RAG automatically. You add a chat with "···" > "Add to project". The project menu has Pin, Archive and Delete. Archive keeps the members and the knowledge. Sharing is Can view or Can edit. | A project gets its own memory plus your non-project memory, but never memory from other projects. A "Use account memory" toggle on the project page isolates it fully. | https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects ; https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context |
| ChatGPT | A project holds chats, files and instructions in one place. You move existing chats in from the Projects menu. Shared projects let collaborators work from the same files, instructions and history. Enterprise admins control access by group. | An optional "project-only memory" setting lets chats reference other chats in the same project but nothing outside it. | https://openai.com/academy/projects |
| Gemini Gems | A Gem is a name, instructions and knowledge files from your device, Drive or NotebookLM. A preview pane lets you test a prompt before saving. "Use Gemini to rewrite instructions" expands a rough draft. You can turn off knowledge citations per Gem. Gems are managed under Settings > Gems > My Gems. From Nov 2026, Gems on personal accounts become "skills". | Not described. | https://support.google.com/gemini/answer/15146780?hl=en |

**For this tool:** A project should be a row with `instructions`, `files[]`, `chats[]` and `memory_scope` (`project-only` or `project+global`). Build it by having projects reuse the existing approved Memory items (Instructions, Rubrics, Examples) as attachments, rather than adding a second instruction store. Borrow the Gems "try it" preview pane for instructions. Staff can test a rubric or instruction against a sample message before they submit it for approval, and that fits your approval flow well.

## 3. Memory and personalisation

| Product | What it does | Source |
|---|---|---|
| ChatGPT | There are two layers. **Saved memories** are things you asked it to keep. **Reference chat history** is insight drawn from past chats, added April 2025. A "Memory updated" notice appears inline when memory changes, with a link to "Manage memories". Settings > Personalization > Manage memory lets you delete one memory or clear all. Deleting a chat does **not** delete memories that came from it. Temporary chat neither reads nor writes memory. | https://openai.com/index/memory-and-new-controls-for-chatgpt/ |
| Claude | Memory is saved as **Topics** under Settings > Your Claude > Manage. You can open, edit or delete each topic, or tell Claude in chat to remember or forget something. Each project has its own memory. Incognito chats are not saved and memory does not touch them. A crossed-out memory icon by the chat title shows that memory is off for that chat. When Claude searches past chats, the search appears as a **tool call**, and the citation links back to the original chat. | https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context ; https://claude.com/blog/memory |
| Claude | You can import and export memory. Enterprise admins can turn memory off for the whole organisation. | https://claude.com/blog/memory |

Unverified: whether either product shows which specific memory was used in a given reply. Neither page says it does.

**For this tool:** Your approve-before-use Memory screen is already stricter than both products, so keep it. Three additions:

- **Inline "Memory suggested" chip.** When the model proposes a memory from a conversation, show it as a chip in the chat ("Suggested: add to Examples, pending approval"). Don't write it silently.
- **"Used N memory items" disclosure.** Put a disclosure under each answer listing the approved items that were injected, with links. This gives the transparency neither lab fully offers.
- **Per-chat memory-off toggle and Temporary chat.** Both are cheap to build.

## 4. Tool use and agent progress

| Product | What it does | Source |
|---|---|---|
| Claude | Thinking shows a "Thinking" indicator with a timer, then a **collapsible "Thinking" section above the answer** containing a summary of the reasoning. The model picker shows model and **Effort** level next to Send. Higher effort uses more of the usage limit. | https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings |
| Claude | A past-chat search renders as a tool call in the transcript. | https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context |
| Claude Research | Research runs several searches, each building on the last, and returns "easy-to-check" inline citations, including to Gmail, Docs and Calendar. The page does not describe how each step appears on screen (unverified). | https://claude.com/resources/articles/research |
| ChatGPT agent | Shows an on-screen running narration of what it is doing. You can pause, stop for partial results, ask for a progress summary, or take over and then resume. It asks permission before consequential actions. Phone notification when done. | https://openai.com/index/introducing-chatgpt-agent/ |
| Gemini Deep Research | Shows a **research plan you can edit before it starts**. The run takes 5–10 minutes and you can leave the chat while it runs. The report opens in a Canvas panel with Share & export (export to Docs, copy) and "Create" for audio or visual versions. | https://support.google.com/gemini/answer/15719111 |
| Vercel AI SDK Elements (reference implementation) | The `Tool` component is a collapsible header with the tool name and a status badge. The badge reads Pending, Running, Awaiting Approval, Completed, Error or Denied. The body shows the input as JSON and the output or error. Completed calls open by default. | https://elements.ai-sdk.dev/components/tool |

**For this tool:** Render each metric tool call as a one-line collapsed step, for example "Read exam participation · Term 3 · 120 ms ✓". It expands to show parameters and the returned figures. Use the AI SDK Elements status vocabulary rather than inventing one. For multi-step jobs such as bulk rubric scoring, adopt the Deep Research **editable plan, then run** pattern ("I'll score 40 responses against Rubric v2 — Start / Edit"). It doubles as a cost gate before anything expensive runs.

## 5. Feedback loops

| Product | What it does | Source |
|---|---|---|
| ChatGPT (2023–24, academic study) | Thumbs up opens a free-text box. Thumbs down opens categories (style, factual error, ignored instructions, unnecessary refusal, laziness, unsafe, other) plus details. After a regenerate it asks "Better / Worse / Same". Occasionally it shows a side-by-side "Which response do you prefer?". | https://arxiv.org/html/2408.15066v2 |
| ChatGPT | Arrows (1/2) for switching between edited-message and regenerated versions disappeared in a Feb 2026 web update, and users complained a lot. This shows people value **visible branches**. | https://community.openai.com/t/chatgpt-web-update-removed-message-version-arrows-cannot-access-edited-message-history/1374666/1 |
| Gemini | Good or Bad response, then an optional reason, free text, and an opt-in to attach uploaded files. The conversation is attached to the feedback. | https://support.google.com/gemini/answer/13275746 |
| Claude (Team/Enterprise) | Thumbs up/down. Admins can switch rating off under Organization settings > Data and Privacy. | https://support.claude.com/en/articles/10504844-managing-user-feedback-settings-on-claude-for-work-team-and-enterprise-plans |

**For this tool:** Unlike the labs, your feedback can actually train *this* app. Make thumbs-down open categories specific to your domain (wrong figure, wrong rubric criterion, tone, missed instruction) and a "Suggest a correction" box. A correction becomes a **draft Example in Memory**, pending approval. That closes the "training via stored feedback" loop with your existing approval gate. Keep edit-and-resend with visible 1/2 branch arrows. Regenerate should be explicit, because each one costs money.

## 6. Generating images and documents

| Product | What it does | Source |
|---|---|---|
| Claude artifacts | Content over about 15 lines that you will reuse opens in a **side panel**, and short content stays inline. Docs export to Word, PDF, Markdown, HTML or Google Docs. You can highlight text and choose "Edit with Claude". In the beta editor each change saves a version, with Undo. | https://support.claude.com/en/articles/9487310-what-are-artifacts-and-how-do-i-use-them.md |
| ChatGPT canvas | Opens a separate canvas automatically, or when you say "use canvas". You can highlight a section to target edits, use a shortcuts menu (length, reading level, polish) and a **Back** button to restore earlier versions. | https://openai.com/index/introducing-canvas/ |
| Gemini Canvas | A side panel with **Previous / Next Version**, select-text-and-prompt, Change length and Change tone, and Share & export (Export to Docs, Slides or PDF, copy). | https://support.google.com/gemini/answer/16047321?hl=en |
| ChatGPT Images | Generates inline in chat, and you can keep chatting while it works. Everything is auto-saved to an **Images library**. Deleting the source chat removes the image. The editor has a select-area tool, undo/redo, and an aspect-ratio picker. Copy, save and share buttons. | https://help-lb.openai.com/en/articles/11084440 |
| Gemini Images | Templates, reference images, up to 4 images per prompt, and a transparent-background option. The editor has Describe, Restyle, Select, Resize and Erase (brush), with undo/redo. Download size depends on plan. Export to Docs. | https://support.google.com/gemini/answer/14286560 |

**For this tool:** Keep short answers inline. Open Word drafts in a right-hand **document panel** (the same slot as the workbook's Analysis panel) with Previous/Next version, highlight-to-revise and a "Download .docx" button. In the Images studio, auto-save to a library and add an aspect-ratio picker. Region editing can wait until later.

## 7. Grounding, citations and human review

| Product | What it does | Source |
|---|---|---|
| NotebookLM | Answers use **only** the sources you select, with inline citations. Hovering a citation shows the quoted passage, and clicking jumps to it in context. If the sources can't answer, it says so. You can pin a reply to the noteboard and keep its citations. | https://support.google.com/notebooklm/answer/16179559?hl=en |
| Microsoft 365 Copilot | Inline citations. Hovering opens the source in a side pane with "Ask Copilot" about it. A **Sources** button lists everything referenced. Per-source toggles in the composer and a Work/Web toggle. | https://support.microsoft.com/en-us/Microsoft-365-Copilot/control-review-sources-copilot-chat |
| Gemini | A **Sources** button inline or at the bottom of a reply opens a side panel of links. If there is no button, no sources were used. | https://support.google.com/gemini/answer/14143489 |

Unverified: Gemini's "double-check" green/orange highlighting. The help page I opened did not describe it.

**For this tool:**

- **Metric answers.** Every number in an answer should carry a citation chip pointing at the tool call and the metric row, with its as-of date. When no metric covers the question, the model should say so, as NotebookLM does, and not estimate.
- **Rubric scorer.** Show one row per criterion with three things: a score, a quoted evidence span that is highlighted in the lesson response when you hover, and Confirm/Override buttons. The run stays "Draft – needs reviewer" until a human confirms it. None of the labs ship a reviewer gate. This one comes from your domain and is the key high-stakes control.

## 8. Cost and usage visibility

| Product | What it does | Source |
|---|---|---|
| Claude | The model picker sits by Send and shows model and Effort. The page says outright that higher effort and thinking use more of the limit. Settings > Usage shows the current session used and time left, plus the weekly reset time. It lists what costs more: long chats, tools and search, higher effort. | https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings ; https://support.claude.com/en/articles/11647753-usage-and-length-limits |
| ChatGPT | The model menu has a Thinking slider (Instant to Pro). When you hit a limit it falls back to another model and shows when the allowance resets. Business admins have a "Higher intelligence" setting. | https://help-lb.openai.com/en/articles/11909943 |

**For this tool:** Default to a cheap fast model, with an "Effort" picker next to Send (Quick / Standard / Deep). Show a small cost estimate on expensive actions: image generation, bulk scoring, Deep runs. Add a per-user and per-ministry monthly budget meter in Settings > Usage, and an admin view of spend by feature. Keep long chats cheap by summarising old turns. Claude's help page names conversation length as a cost driver.

---

## Priority list (most valuable first)

| # | Pattern | Why | Effort |
|---|---|---|---|
| 1 | **Collapsible tool-call steps with status badge** (AI SDK Elements `Tool` style) for metric reads | Builds trust in the numbers and makes debugging easy. Needed before the metric tools ship. | **Cheap** (off-the-shelf component) |
| 2 | **Citation chips on every metric figure**, linked to the tool result, plus "no data" refusals | Stops invented numbers. NotebookLM and Copilot pattern. | Cheap–medium |
| 3 | **Rubric scorer review card**: score, evidence quote highlighted in the source, Confirm/Override, Draft state until confirmed | The high-stakes output needs a human gate | Medium |
| 4 | **Row "⋯" menu**: Pin / Rename / Move to project / Archive / Delete (confirm), a Pinned group, an Archived view | Standard everywhere and expected by users | **Cheap** |
| 5 | **Projects** = instructions + files + chats + memory scope toggle, reusing approved Memory items | Claude and ChatGPT model. Gives MoEV and MOED teams separate contexts. | Medium |
| 6 | **Feedback → draft Example in Memory**: thumbs-down categories plus "Suggest a correction", routed to the approval queue | Turns feedback into real "training" through your existing gate | **Cheap** (reuses Memory approval) |
| 7 | **"Used N memory items" disclosure** under answers, and a "Memory suggested" chip | More transparency than the labs offer. Lets staff check which approved items were used. | **Cheap** |
| 8 | **Effort picker next to Send, cheap default model, Usage page with budget meter** | Cost per request is a stated priority | Cheap (picker) / Medium (metering) |
| 9 | **Editable plan → Start** for bulk or long jobs (bulk scoring, reports) | Deep Research pattern. Doubles as a cost confirmation. | Medium |
| 10 | **Document side panel** with versions, highlight-to-revise and .docx download | Same slot as the Analysis panel. Artifacts and Canvas pattern. | Medium |
| 11 | **Cmd+K search** over chat titles, then content | Claude new look | **Cheap** (titles) |
| 12 | **Image library** with auto-save and an aspect-ratio picker in the Images studio | ChatGPT and Gemini pattern | Cheap |

**Notes on verification**

- help.openai.com article URLs returned client errors. I used openai.com, the help-lb.openai.com mirror, and TechRadar (for the pin limit) instead.
- Not confirmed from any official page:
  - how ChatGPT or Claude visually list individual web-search or tool steps in chat (Claude's own pages say only that a past-chat search "appears as a tool call");
  - whether either product shows which memory was used in a reply;
  - Gemini's double-check colours.
