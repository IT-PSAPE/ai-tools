// Provider-neutral message and tool types. Any OpenAI-compatible endpoint
// (Gemini, OpenRouter, Ollama, OpenAI) maps onto these, and so does the offline provider.
export type ToolCall={id:string;name:string;arguments:string}
export type Message=
  |{role:'system';content:string}
  |{role:'user';content:string}
  |{role:'assistant';content:string;toolCalls?:ToolCall[]}
  |{role:'tool';toolCallId:string;name:string;content:string}

export type PropSchema=
  |{type:'string';description?:string;enum?:readonly string[];maxLength?:number}
  |{type:'number'|'integer';description?:string;minimum?:number;maximum?:number}
  |{type:'boolean';description?:string}
  |{type:'array';description?:string;items:PropSchema;maxItems?:number}
  |{type:'object';description?:string;properties:Record<string,PropSchema>;required?:readonly string[]}
export type ObjectSchema={type:'object';properties:Record<string,PropSchema>;required?:readonly string[]}
export type ToolSpec={name:string;description:string;parameters:ObjectSchema}

export type Usage={inputTokens:number;outputTokens:number}
export type ModelRequest={messages:Message[];tools?:ToolSpec[];maxOutputTokens?:number;temperature?:number;json?:boolean;signal?:AbortSignal}
export type ModelResponse={text:string;toolCalls:ToolCall[];usage?:Usage;finish:'stop'|'tool_calls'|'length'}
export interface ModelProvider{
  /** Shown to people, for example "Offline demo" or "gemini-flash-lite". */
  readonly label:string
  /** False for the rule-based offline provider, so the UI can say replies are a demo. */
  readonly live:boolean
  complete(request:ModelRequest):Promise<ModelResponse>
}
