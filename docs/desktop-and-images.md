# Desktop shell and Images design notes

| Reference | Pattern we used | What we left out |
| --- | --- | --- |
| [T3 Code desktop screenshot](https://t3.codes/_astro/app-desktop.BHuzLVLF.webp), [ChatGPT/Codex desktop guide](https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app) | One navigation rail and full remaining work surface, with Settings pinned below the chat history. | Project/device switchers and extra toolbar rows. |
| [Claude desktop navigation](https://support.claude.com/en/articles/18694317-get-started-with-the-new-look-in-claude), [ChatGPT Memory](https://help.openai.com/en/articles/8590148-memory-in-chatgpt) | Account identity in the footer; Memory one level inside Settings, with Guidance still reachable from the conversation. | A fake signed-in user. If no account profile is supplied, the footer says Local preview. |
| [Codex side-panel example, page 24](https://cdn.openai.com/pdf/8a9f00cf-d379-4e20-b06f-dd7ba5196a11/OAI_WhitePaper_Codex-maxxing26.pdf#page=24) | Optional Analysis beside the document, not below it; a mobile sheet when there is no space to show both. | Full-screen takeover and a permanent report dashboard. |
| [Firefly Generations](https://helpx.adobe.com/firefly/web/unified-generation-and-editing-experience/generate-and-edit-content.html), [Midjourney Create](https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web) | Bottom composer with an inline aspect ratio, output-first history, and an inspector that keeps image actions with the result. | Credit, model and editor controls while there is no provider. |
| [Ideogram Create](https://docs.ideogram.ai/create/create), [ChatGPT Images](https://help.openai.com/en/articles/11084440-images-in-chatgpt), [Gemini Images](https://support.google.com/gemini/answer/14286560?co=GENIE.PlatformDesktop&hl=en) | Prompt starters and reuse that fills the prompt and layout without submitting. Ctrl/Cmd+Enter submits; Enter inserts a newline. | Reference-image upload and follow-up edits that the local sample workflow cannot perform. |

## What to check

- Start in either app. Open its workbook from the rail, edit a cell, open Analysis, switch to Images and reopen the workbook. The rail remains visible on desktop, the grid fills the remaining pane, and the edit survives navigation. On a phone, the rail is a drawer and Analysis is a dismissible sheet.
- Open Settings from the button to the right of the profile. Memory is intentionally absent from the main navigation. The shell accepts an account profile with a name and optional avatar URL; actual login is not wired.
- In Images, select a starter, choose the ratio and create a sample. Open the result, download it or use its prompt, and create another without losing the first. Samples are SVG previews created in the browser. History survives navigation during the session, not a page reload.
