# Interface direction

V1 borrows the interaction pattern, not the brand: a quiet left rail, centred empty chat, a rounded composer, then messages above a docked composer once a conversation starts. The workspace name stays visible. MoEV and MOED tools sit in the rail rather than competing with the default conversation. Small screens keep the same content and use a keyboard-dismissible Base UI dialog for navigation. No copied logo, artwork, or non-functional voice control.

- [ChatGPT desktop reference screenshot](https://www.guideflow.com/tutorial/how-to-change-your-account-appearance-in-chatgpt)
- [OpenAI's Canvas interface examples](https://openai.com/index/introducing-canvas/)
- [Fernando Rojo, Composition Is All You Need](https://www.youtube.com/watch?v=4KvbVq3Eg5w) and the [companion composition pattern](https://www.components.build/composition): assemble a composer from Root, Input, Toolbar and Send, rather than add workflow-specific flags to a single component.
- [Base UI composition handbook](https://base-ui.com/react/handbook/composition): use real primitives for buttons, switcher menu and drawers/dialogs rather than reimplementing their keyboard and focus behavior.
- [Theo Browne, Why is every React site so slow?](https://www.youtube.com/watch?v=INLq9RPAYUw): the app shell and composer are synchronous; secondary tools are imported on intent and get their own loading/error boundary. CSV and Word code do not block first chat render; DOCX loads only on export. The sender shows the outgoing message before awaiting a reply, with an 8-second timeout and retry rather than a full-screen spinner.

Tailwind utilities style the shared pieces alongside the app's layout styles. Each ministry has its own entry point and app identity. App chrome, conversations and feature modules are shared without an app switcher. Persistence, live inference and deployment remain out of scope for this pilot.
