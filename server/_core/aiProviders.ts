import { z } from "zod";
import { recordDiagnostic } from "./diagnostics";

const inputSchema = z.object({
  level: z.string().min(1).max(50), grade: z.string().min(1).max(30),
  pathway: z.string().max(60).optional(), subject: z.string().min(1).max(120),
  docType: z.string().min(1).max(100), term: z.string().min(1).max(30),
  weeks: z.coerce.number().int().min(1).max(52), teacher: z.string().max(120).optional(),
  school: z.string().max(160).optional(), additionalInstructions: z.string().max(4000).optional(),
});
export type TeachingDocumentInput = z.infer<typeof inputSchema>;

const guidance: Record<string,string> = {
  "Schemes of Work": "Create a week-by-week scheme table with Week, Lesson, Strand, Sub-strand, Specific Learning Outcomes, Learning Experiences, Key Inquiry Questions, Core Competencies, PCIs, Values, Resources, Assessment, and Teacher Reflection columns.",
  "Lesson Plans": "Create a complete lesson plan with lesson details, specific learning outcomes, success criteria, resources, introduction, timed learning activities, differentiation, assessment for learning, closure, and teacher reflection.",
  "Lesson Notes": "Create structured teacher notes with key vocabulary, accurate explanations, worked examples, learner activities, misconceptions, checks for understanding, and a short assessment."
};
function buildPrompt(i: TeachingDocumentInput) {
  return `Generate a classroom-ready ${i.docType} for BRITECH EDU RESOURCES.
Context: Curriculum section ${i.level}; Grade ${i.grade}; Pathway ${i.pathway || "Not applicable"}; Subject ${i.subject}; Term ${i.term}; Teaching weeks ${i.weeks}; School ${i.school || "Not provided"}; Teacher ${i.teacher || "Not provided"}; Additional instructions ${i.additionalInstructions || "None"}.
Requirements: ${guidance[i.docType] ?? `Create a professional ${i.docType} suitable for a Kenyan teacher.`}
Use professional English and Kenyan classroom context. Use markdown headings and tables where useful. Do not invent official curriculum strands, outcomes, policies or requirements not supplied. Where uncertain, label "Teacher verification required" and provide an editable placeholder. Keep activities practical, learner-centred, inclusive and competency-focused. Return only document content.`;
}
type Provider = { name:string; key:string; url:string; model:string; kind:"openai"|"gemini" };
const providers: Provider[] = [
  {name:"Groq",key:"GROQ_API_KEY",url:"https://api.groq.com/openai/v1/chat/completions",model:process.env.GROQ_MODEL || "llama-3.3-70b-versatile",kind:"openai"},
  {name:"Google Gemini",key:"GEMINI_API_KEY",url:"https://generativelanguage.googleapis.com/v1beta/models",model:process.env.GEMINI_MODEL || "gemini-2.0-flash",kind:"gemini"},
  {name:"Cerebras",key:"CEREBRAS_API_KEY",url:"https://api.cerebras.ai/v1/chat/completions",model:process.env.CEREBRAS_MODEL || "llama-3.3-70b",kind:"openai"},
  {name:"SambaNova",key:"SAMBANOVA_API_KEY",url:"https://api.sambanova.ai/v1/chat/completions",model:process.env.SAMBANOVA_MODEL || "Meta-Llama-3.3-70B-Instruct",kind:"openai"},
  {name:"OpenRouter",key:"OPENROUTER_API_KEY",url:"https://openrouter.ai/api/v1/chat/completions",model:process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",kind:"openai"},
  {name:"Hugging Face",key:"HUGGINGFACE_API_KEY",url:"https://router.huggingface.co/v1/chat/completions",model:process.env.HUGGINGFACE_MODEL || "meta-llama/Llama-3.3-70B-Instruct",kind:"openai"},
];
const configured = () => providers.filter(p => Boolean(process.env[p.key]?.trim()));
export function getAIProviderStatus() {
  const ready = configured();
  return { provider: ready[0]?.name ?? "No free AI provider configured", configured: ready.length > 0, availableProviders: ready.map(p=>p.name), configuredCount: ready.length, totalProviders: providers.length, fallbackEnabled: true };
}
async function callProvider(p: Provider, prompt: string): Promise<string> {
  const key = process.env[p.key]!.trim();
  const signal = AbortSignal.timeout(50_000);
  let response: Response;
  if (p.kind === "gemini") {
    response = await fetch(`${p.url}/${p.model}:generateContent?key=${encodeURIComponent(key)}`, {
      method:"POST", headers:{"Content-Type":"application/json"}, signal,
      body:JSON.stringify({systemInstruction:{parts:[{text:"You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps."}]},contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:6000}})
    });
  } else {
    response = await fetch(p.url,{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json",...(p.name==="OpenRouter"?{"HTTP-Referer":"https://britech-edu-resources.vercel.app","X-Title":"BRITECH EDU RESOURCES"}:{})},signal,
      body:JSON.stringify({model:p.model,temperature:0.35,max_tokens:6000,messages:[{role:"system",content:"You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps."},{role:"user",content:prompt}]})});
  }
  if (!response.ok) {
    const body = await response.text().catch(()=>"");
    let code = "provider_error";
    try { const parsed=JSON.parse(body); code=parsed?.error?.code || parsed?.error?.type || parsed?.code || code; } catch {}
    throw Object.assign(new Error(`${p.name} returned HTTP ${response.status}`),{status:response.status,code});
  }
  const data:any = await response.json();
  const content = p.kind==="gemini" ? data?.candidates?.[0]?.content?.parts?.map((x:any)=>x.text||"").join("\n") : data?.choices?.[0]?.message?.content;
  if (typeof content!=="string" || !content.trim()) throw new Error(`${p.name} returned an empty response`);
  return content.trim();
}
export async function generateTeachingDocument(raw: TeachingDocumentInput) {
  const input=inputSchema.parse(raw), ready=configured();
  if (!ready.length) {
    const message="AI generation is not configured. Add at least one free AI provider API key in Vercel Environment Variables (Groq, Gemini, Cerebras, SambaNova, OpenRouter or Hugging Face).";
    recordDiagnostic({level:"error",category:"ai",event:"No AI providers configured",message});
    throw new Error(message);
  }
  const failures:string[]=[];
  for (const provider of ready) {
    try {
      const content=await callProvider(provider,buildPrompt(input));
      recordDiagnostic({level:"info",category:"ai",event:"Document generated",message:`Generation succeeded using ${provider.name}`});
      return {content,provider:provider.name,model:provider.model};
    } catch (error) {
      const status=(error as any)?.status;
      const message=error instanceof Error?error.message:"Unknown provider error";
      failures.push(message);
      recordDiagnostic({level:"warning",category:"ai",event:"AI provider failed; trying fallback",message,code:String((error as any)?.code||"provider_error"),status});
    }
  }
  recordDiagnostic({level:"error",category:"ai",event:"All AI providers failed",message:`All ${ready.length} configured providers failed.`});
  throw new Error(`All configured free AI providers are unavailable right now. Tried: ${ready.map(p=>p.name).join(", ")}. Please try again shortly.`);
}
