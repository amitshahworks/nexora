import { LeadStage, LeadStatus } from "@prisma/client";

export type AiCallingProviderUsed = "GEMINI" | "OPENAI" | "SIMULATED_AI";

export interface ConversationTurnEntry {
  speaker: "AI" | "STUDENT";
  text: string;
  timestamp: string;
}

export interface GenerateAiAdmissionCallInput {
  leadName: string;
  leadEmail?: string | null;
  leadSource?: string | null;
  leadStatus: LeadStatus;
  leadStage: LeadStage;
  recentNotes: string[];
  organizationName: string;
  counselorName: string;
  purpose: string;
  config?: Record<string, unknown>;
}

export interface AiAdmissionCallPlan {
  aiProvider: AiCallingProviderUsed;
  aiSimulated: boolean;
  openingGreeting: string;
  script: string;
  talkingPoints: string[];
  suggestedFollowUpAction: string;
  recommendedStage: LeadStage;
}

export interface GenerateAiConversationTurnInput {
  leadName: string;
  leadStatus: LeadStatus;
  leadStage: LeadStage;
  recentNotes: string[];
  organizationName: string;
  counselorName: string;
  purpose: string;
  studentSpeech: string;
  conversationHistory: ConversationTurnEntry[];
  turnCount: number;
  config?: Record<string, unknown>;
}

export type AiCallOutcome =
  | "ANSWERED"
  | "NO_ANSWER"
  | "BUSY"
  | "CALLBACK_REQUESTED"
  | "INTERESTED"
  | "NOT_INTERESTED"
  | "COMPLETED";

export interface AiConversationTurnResult {
  aiProvider: AiCallingProviderUsed;
  aiSimulated: boolean;
  replyText: string;
  shouldEndCall: boolean;
  detectedOutcome: AiCallOutcome;
  recommendedStage?: LeadStage;
  scheduleFollowUp: boolean;
  followUpTitle: string;
  followUpOffsetHours: number;
  sendWhatsAppFollowUp: boolean;
  whatsAppFollowUpMessage: string;
  summary: string;
}

export interface SummarizeAiConversationInput {
  leadName: string;
  leadStage: LeadStage;
  organizationName: string;
  purpose: string;
  conversationHistory: ConversationTurnEntry[];
  config?: Record<string, unknown>;
}

function getStringConfig(
  config: Record<string, unknown> | undefined,
  key: string,
  envKey: string
): string | undefined {
  const fromConfig = config?.[key];
  if (typeof fromConfig === "string" && fromConfig.trim()) {
    return fromConfig.trim();
  }
  const fromEnv = process.env[envKey];
  if (typeof fromEnv === "string" && fromEnv.trim()) {
    return fromEnv.trim();
  }
  return undefined;
}

function defaultStageGuidance(stage: LeadStage): {
  focus: string;
  recommendedStage: LeadStage;
  followUpAction: string;
} {
  switch (stage) {
    case LeadStage.NEW:
      return {
        focus: "understand program interest, eligibility, and preferred intake",
        recommendedStage: LeadStage.CONTACTED,
        followUpAction: "Send program brochure on WhatsApp and schedule counseling call",
      };
    case LeadStage.CONTACTED:
      return {
        focus: "qualify academic background and book admission counselling",
        recommendedStage: LeadStage.COUNSELLING,
        followUpAction: "Confirm counselling session and required admission documents",
      };
    case LeadStage.COUNSELLING:
      return {
        focus: "review shortlisted programs and collect pending application documents",
        recommendedStage: LeadStage.DOCUMENT_PENDING,
        followUpAction: "Request pending academic and ID documents",
      };
    case LeadStage.DOCUMENT_PENDING:
      return {
        focus: "verify pending documents and prepare for admission fee confirmation",
        recommendedStage: LeadStage.PAYMENT_PENDING,
        followUpAction: "Follow up on pending documents and fee payment schedule",
      };
    case LeadStage.PAYMENT_PENDING:
      return {
        focus: "assist with pending admission fee steps and seat confirmation deadline",
        recommendedStage: LeadStage.ADMISSION_DONE,
        followUpAction: "Follow up on fee receipt confirmation within 24 hours",
      };
    case LeadStage.ADMISSION_DONE:
      return {
        focus: "welcome the enrolled student and share onboarding orientation schedule",
        recommendedStage: LeadStage.ADMISSION_DONE,
        followUpAction: "Confirm onboarding document verification",
      };
    case LeadStage.LOST:
      return {
        focus: "check if the applicant would like to reconsider for upcoming intake",
        recommendedStage: LeadStage.CONTACTED,
        followUpAction: "Follow up only if candidate expresses renewed interest",
      };
    default:
      return {
        focus: "assist with admission enquiry and next counseling steps",
        recommendedStage: LeadStage.CONTACTED,
        followUpAction: "Schedule follow-up with admission counselor",
      };
  }
}

function parseJsonObject(rawText: string): Record<string, unknown> | null {
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "");
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

// Temporary one-shot diagnostic. Log structured Google fields only.
let geminiPreflightRecorded = false;
const geminiRequestFields = new Set([
  "request", "generatecontentrequest", "model", "systeminstruction", "contents",
  "parts", "role", "text", "generationconfig", "temperature", "responsemimetype",
  "responseschema", "responsejsonschema",
]);

type GeminiErrorBody = {
  error?: { status?: unknown; message?: unknown; details?: Array<{
    "@type"?: string;
    reason?: unknown;
    fieldViolations?: Array<{ field?: unknown }>;
  }> };
};

async function logGeminiPreflight(response: Response, model: string, key: string) {
  const payload: GeminiErrorBody | null = response.ok ? null : await response.json().catch(() => null);
  const error = payload?.error;
  const details = Array.isArray(error?.details) ? error.details : [];
  const reason = details.find((item) => item?.["@type"] === "type.googleapis.com/google.rpc.ErrorInfo")?.reason;
  const safeReason = (value: unknown): string | null =>
    typeof value === "string" && /^[A-Z][A-Z0-9_]{1,63}$/.test(value) && !value.includes(key)
      ? value
      : null;
  let reasonCode = safeReason(reason) ?? safeReason(error?.status);
  if (reasonCode === "FAILED_PRECONDITION" && typeof error?.message === "string") {
    // Match known explanations, while keeping Google's raw message out of logs.
    const message = error.message.toLowerCase();
    if (message.includes("user location is not supported for the api use")) {
      reasonCode = "LOCATION_NOT_SUPPORTED";
    } else if (message.includes("free tier is not available in your country")) {
      reasonCode = "FREE_TIER_REGION_UNAVAILABLE";
    } else if (message.includes("free tier is not available for this project")) {
      reasonCode = "FREE_TIER_PROJECT_UNAVAILABLE";
    }
  }
  const rejectedFields = details.flatMap((item) => {
    if (item?.["@type"] !== "type.googleapis.com/google.rpc.BadRequest" || !Array.isArray(item.fieldViolations)) {
      return [];
    }
    return item.fieldViolations.map((violation) => violation?.field).filter((field): field is string =>
      typeof field === "string" && field.length <= 120 && !field.includes(key) &&
      field.split(".").every((part) => /^[A-Za-z_]+(?:\[\d{1,6}\])?$/.test(part) &&
        geminiRequestFields.has(part.replace(/\[\d+\]$/, "").replace(/_/g, "").toLowerCase()))
    );
  });

  console.warn("Gemini preflight diagnostic", {
    model: /^(?:models\/)?(?:gemini|gemma)-[a-z0-9][a-z0-9.-]{0,79}$/.test(model) && !model.includes(key)
      ? model
      : "[redacted]",
    httpStatus: response.status,
    reason: reasonCode,
    rejectedFields: [...new Set(rejectedFields)].slice(0, 10),
  });
}

async function invokeGeminiJson(
  geminiKey: string,
  systemInstruction: string,
  userPrompt: string,
  config?: Record<string, unknown>,
  diagnosePreflight = false
): Promise<Record<string, unknown> | null> {
  const model =
    getStringConfig(config, "aiModel", "GEMINI_MODEL") || "gemini-3.5-flash-lite";
  const captureDiagnostic = diagnosePreflight && !geminiPreflightRecorded;
  if (captureDiagnostic) geminiPreflightRecorded = true;
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(12000),
    }
  );

  if (captureDiagnostic) await logGeminiPreflight(response, model, geminiKey);
  if (!response.ok) {
    return null;
  }
  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return content ? parseJsonObject(content) : null;
}

async function invokeOpenAiJson(
  openAiKey: string,
  systemInstruction: string,
  userPrompt: string,
  config?: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  const model = getStringConfig(config, "aiModel", "OPENAI_MODEL") || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openAiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemInstruction },
        { role: "user", content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    return null;
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  return content ? parseJsonObject(content) : null;
}

/**
 * Invokes the configured AI provider with Gemini preferred over OpenAI.
 */
async function invokeAiJsonCompletion(
  systemInstruction: string,
  userPrompt: string,
  config?: Record<string, unknown>,
  diagnosePreflight = false
): Promise<{
  json: Record<string, unknown> | null;
  provider: AiCallingProviderUsed;
  simulated: boolean;
}> {
  const preferred =
    typeof config?.preferredAiProvider === "string"
      ? config.preferredAiProvider.trim().toUpperCase()
      : "GEMINI";
  const geminiKey = getStringConfig(config, "geminiApiKey", "GEMINI_API_KEY");
  const openAiKey = getStringConfig(config, "openaiApiKey", "OPENAI_API_KEY");

  const order: Array<"GEMINI" | "OPENAI"> =
    preferred === "OPENAI" ? ["OPENAI", "GEMINI"] : ["GEMINI", "OPENAI"];

  for (const candidate of order) {
    try {
      if (candidate === "GEMINI" && geminiKey) {
        const json = await invokeGeminiJson(
          geminiKey,
          systemInstruction,
          userPrompt,
          config,
          diagnosePreflight
        );
        if (json) {
          return { json, provider: "GEMINI", simulated: false };
        }
      }
      if (candidate === "OPENAI" && openAiKey) {
        const json = await invokeOpenAiJson(
          openAiKey,
          systemInstruction,
          userPrompt,
          config
        );
        if (json) {
          return { json, provider: "OPENAI", simulated: false };
        }
      }
    } catch {
      // Try next configured provider or safe deterministic fallback.
    }
  }

  return { json: null, provider: "SIMULATED_AI", simulated: true };
}

function buildSimulatedAiPlan(
  input: GenerateAiAdmissionCallInput
): AiAdmissionCallPlan {
  const guidance = defaultStageGuidance(input.leadStage);
  const latestNote = input.recentNotes[0]
    ? ` Previous enquiry context: ${input.recentNotes[0]}.`
    : "";
  const openingGreeting = `Hello ${input.leadName}, this is the AI Admissions Assistant calling on behalf of ${input.counselorName} at ${input.organizationName}.`;
  const script = `${openingGreeting} I am calling regarding ${input.purpose}. Our goal today is to ${guidance.focus}.${latestNote} Could you confirm your availability or any questions about admission?`;

  const talkingPoints = [
    `Confirm applicant name (${input.leadName}) and interest in ${input.organizationName}`,
    `Current pipeline stage (${input.leadStage.replace(/_/g, " ")}): ${guidance.focus}`,
    ...(input.recentNotes[0] ? [`Reference recent note: ${input.recentNotes[0]}`] : []),
    `Objective: ${input.purpose}`,
  ];

  return {
    aiProvider: "SIMULATED_AI",
    aiSimulated: true,
    openingGreeting,
    script: script.slice(0, 1200),
    talkingPoints,
    suggestedFollowUpAction: guidance.followUpAction,
    recommendedStage: guidance.recommendedStage,
  };
}

export async function generateAiAdmissionCallPlan(
  input: GenerateAiAdmissionCallInput,
  diagnosePreflight = false
): Promise<AiAdmissionCallPlan> {
  const fallback = buildSimulatedAiPlan(input);
  const guidance = defaultStageGuidance(input.leadStage);
  const notesSummary =
    input.recentNotes.length > 0 ? input.recentNotes.join(" | ") : "None";

  const userPrompt = [
    "Return valid JSON only with keys: openingGreeting (string), script (string under 700 chars), talkingPoints (array of 3-4 short strings), suggestedFollowUpAction (string).",
    `Institution: ${input.organizationName}`,
    `Counselor: ${input.counselorName}`,
    `Lead Name: ${input.leadName}`,
    `Lead Source: ${input.leadSource ?? "Direct"}`,
    `Lead Status: ${input.leadStatus}`,
    `Lead Stage: ${input.leadStage} (${guidance.focus})`,
    `Recent Notes / Enquiry Context: ${notesSummary}`,
    `Call Purpose: ${input.purpose}`,
  ].join("\n");

  const aiResult = await invokeAiJsonCompletion(
    "You are a polite, helpful educational institution admissions voice assistant. Output valid JSON only.",
    userPrompt,
    input.config,
    diagnosePreflight
  );

  if (!aiResult.json) {
    return fallback;
  }

  const parsed = aiResult.json;
  const openingGreeting =
    typeof parsed.openingGreeting === "string" && parsed.openingGreeting.trim()
      ? parsed.openingGreeting.trim()
      : fallback.openingGreeting;
  const script =
    typeof parsed.script === "string" && parsed.script.trim()
      ? parsed.script.trim().slice(0, 1200)
      : fallback.script;
  const talkingPoints = Array.isArray(parsed.talkingPoints)
    ? parsed.talkingPoints
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .slice(0, 5)
    : fallback.talkingPoints;
  const suggestedFollowUpAction =
    typeof parsed.suggestedFollowUpAction === "string" &&
    parsed.suggestedFollowUpAction.trim()
      ? parsed.suggestedFollowUpAction.trim()
      : fallback.suggestedFollowUpAction;

  return {
    aiProvider: aiResult.provider,
    aiSimulated: aiResult.simulated,
    openingGreeting,
    script,
    talkingPoints: talkingPoints.length > 0 ? talkingPoints : fallback.talkingPoints,
    suggestedFollowUpAction,
    recommendedStage: fallback.recommendedStage,
  };
}

function normalizeOutcome(raw: unknown): AiCallOutcome {
  const valid: AiCallOutcome[] = [
    "ANSWERED",
    "NO_ANSWER",
    "BUSY",
    "CALLBACK_REQUESTED",
    "INTERESTED",
    "NOT_INTERESTED",
    "COMPLETED",
  ];
  return typeof raw === "string" && valid.includes(raw as AiCallOutcome)
    ? (raw as AiCallOutcome)
    : "ANSWERED";
}

function normalizeStage(raw: unknown): LeadStage | undefined {
  if (typeof raw !== "string") return undefined;
  return Object.values(LeadStage).includes(raw as LeadStage)
    ? (raw as LeadStage)
    : undefined;
}

function buildFallbackConversationTurn(
  input: GenerateAiConversationTurnInput
): AiConversationTurnResult {
  const lower = input.studentSpeech.toLowerCase();
  const isNegative =
    /\b(not interested|no thanks|cancel|stop|already joined|wrong number)\b/.test(lower);
  const wantsCallback =
    /\b(call later|busy|tomorrow|evening|callback|call back|reschedule)\b/.test(lower);
  const isInterested =
    /\b(yes|interested|fee|fees|visit|admission|apply|details|brochure|scholarship|sure|okay|ok)\b/.test(
      lower
    );

  if (isNegative) {
    return {
      aiProvider: "SIMULATED_AI",
      aiSimulated: true,
      replyText: `Thank you for letting us know, ${input.leadName}. We will update your preference at ${input.organizationName}. Have a good day.`,
      shouldEndCall: true,
      detectedOutcome: "NOT_INTERESTED",
      recommendedStage: LeadStage.LOST,
      scheduleFollowUp: false,
      followUpTitle: "Close enquiry after call",
      followUpOffsetHours: 24,
      sendWhatsAppFollowUp: false,
      whatsAppFollowUpMessage: "",
      summary: `Student declined admission interest during AI call: "${input.studentSpeech}"`,
    };
  }

  if (wantsCallback) {
    return {
      aiProvider: "SIMULATED_AI",
      aiSimulated: true,
      replyText: `Of course, ${input.leadName}. We have noted your callback request, and ${input.counselorName} from ${input.organizationName} will also send details on WhatsApp. Speak soon!`,
      shouldEndCall: true,
      detectedOutcome: "CALLBACK_REQUESTED",
      recommendedStage:
        input.leadStage === LeadStage.NEW ? LeadStage.CONTACTED : undefined,
      scheduleFollowUp: true,
      followUpTitle: "Callback requested during AI admission call",
      followUpOffsetHours: 24,
      sendWhatsAppFollowUp: true,
      whatsAppFollowUpMessage: `Hi ${input.leadName}, thanks for speaking with ${input.organizationName}. As requested, our counselor ${input.counselorName} will follow up with you shortly.`,
      summary: `Student requested callback: "${input.studentSpeech}"`,
    };
  }

  const endAfterMultipleTurns = input.turnCount >= 4;
  if (isInterested || endAfterMultipleTurns) {
    const nextStage =
      input.leadStage === LeadStage.NEW
        ? LeadStage.CONTACTED
        : input.leadStage === LeadStage.CONTACTED
          ? LeadStage.COUNSELLING
          : input.leadStage === LeadStage.DOCUMENT_PENDING
            ? LeadStage.PAYMENT_PENDING
            : undefined;
    return {
      aiProvider: "SIMULATED_AI",
      aiSimulated: true,
      replyText: endAfterMultipleTurns
        ? `Thank you, ${input.leadName}. I have shared your update with ${input.counselorName} at ${input.organizationName} and we will send your next admission steps on WhatsApp. Goodbye!`
        : `Great to hear that, ${input.leadName}. ${input.organizationName} can help you with ${defaultStageGuidance(input.leadStage).focus}. Would you like ${input.counselorName} to schedule a counseling follow-up or send details on WhatsApp?`,
      shouldEndCall: endAfterMultipleTurns,
      detectedOutcome: isInterested ? "INTERESTED" : "COMPLETED",
      recommendedStage: nextStage,
      scheduleFollowUp: true,
      followUpTitle: "Admission counseling & fee/document follow-up",
      followUpOffsetHours: 24,
      sendWhatsAppFollowUp: true,
      whatsAppFollowUpMessage: `Hi ${input.leadName}, thank you for speaking with ${input.organizationName}. Our counselor ${input.counselorName} will assist you with your next admission steps (${input.purpose}).`,
      summary: `Student responded positively during AI call: "${input.studentSpeech}"`,
    };
  }

  return {
    aiProvider: "SIMULATED_AI",
    aiSimulated: true,
    replyText: `Thank you for sharing that, ${input.leadName}. Regarding ${input.purpose} at ${input.organizationName}, are you interested in proceeding with counseling or receiving the fee and course details on WhatsApp?`,
    shouldEndCall: false,
    detectedOutcome: "ANSWERED",
    scheduleFollowUp: false,
    followUpTitle: "Admission enquiry follow-up",
    followUpOffsetHours: 24,
    sendWhatsAppFollowUp: false,
    whatsAppFollowUpMessage: `Hi ${input.leadName}, thanks for connecting with ${input.organizationName} regarding ${input.purpose}.`,
    summary: `Student response captured: "${input.studentSpeech}"`,
  };
}

/**
 * Generates an autonomous two-way AI spoken reply to a student's speech utterance.
 */
export async function generateAiConversationTurn(
  input: GenerateAiConversationTurnInput
): Promise<AiConversationTurnResult> {
  const fallback = buildFallbackConversationTurn(input);
  const transcript = input.conversationHistory
    .slice(-8)
    .map((t) => `${t.speaker}: ${t.text}`)
    .join("\n");

  const prompt = [
    "You are on a live two-way admissions phone call with a prospective student.",
    "Respond concisely in natural spoken English (max 2 short sentences in replyText, plain text, no markdown/SSML).",
    "Return JSON only with keys:",
    "replyText (string), shouldEndCall (boolean), detectedOutcome (ANSWERED|INTERESTED|CALLBACK_REQUESTED|NOT_INTERESTED|COMPLETED), recommendedStage (optional LeadStage: CONTACTED|COUNSELLING|DOCUMENT_PENDING|PAYMENT_PENDING|ADMISSION_DONE|LOST), scheduleFollowUp (boolean), followUpTitle (string), followUpOffsetHours (integer 1-168), sendWhatsAppFollowUp (boolean), whatsAppFollowUpMessage (string), summary (string).",
    `Institution: ${input.organizationName}`,
    `Counselor: ${input.counselorName}`,
    `Student Name: ${input.leadName}`,
    `Current Stage: ${input.leadStage}`,
    `Call Objective: ${input.purpose}`,
    `Recent CRM Notes: ${input.recentNotes.join(" | ") || "None"}`,
    `Turn Number: ${input.turnCount}`,
    `Conversation So Far:\n${transcript || "(Call just started)"}`,
    `Latest Student Speech: ${input.studentSpeech}`,
  ].join("\n");

  const aiResult = await invokeAiJsonCompletion(
    "You are an autonomous two-way AI admissions voice counselor for an educational institution. Reply warmly, concisely, and strictly in valid JSON.",
    prompt,
    input.config
  );

  if (!aiResult.json) {
    return fallback;
  }

  const parsed = aiResult.json;
  const replyText =
    typeof parsed.replyText === "string" && parsed.replyText.trim()
      ? parsed.replyText.trim().slice(0, 450)
      : fallback.replyText;
  const shouldEndCall =
    typeof parsed.shouldEndCall === "boolean"
      ? parsed.shouldEndCall
      : input.turnCount >= 5;
  const detectedOutcome = normalizeOutcome(parsed.detectedOutcome);
  const recommendedStage = normalizeStage(parsed.recommendedStage);
  const scheduleFollowUp =
    typeof parsed.scheduleFollowUp === "boolean"
      ? parsed.scheduleFollowUp
      : detectedOutcome === "INTERESTED" || detectedOutcome === "CALLBACK_REQUESTED";
  const followUpTitle =
    typeof parsed.followUpTitle === "string" && parsed.followUpTitle.trim()
      ? parsed.followUpTitle.trim().slice(0, 120)
      : fallback.followUpTitle;
  const followUpOffsetHours =
    typeof parsed.followUpOffsetHours === "number" &&
    Number.isFinite(parsed.followUpOffsetHours) &&
    parsed.followUpOffsetHours >= 1 &&
    parsed.followUpOffsetHours <= 168
      ? Math.round(parsed.followUpOffsetHours)
      : 24;
  const sendWhatsAppFollowUp =
    typeof parsed.sendWhatsAppFollowUp === "boolean"
      ? parsed.sendWhatsAppFollowUp
      : scheduleFollowUp;
  const whatsAppFollowUpMessage =
    typeof parsed.whatsAppFollowUpMessage === "string" &&
    parsed.whatsAppFollowUpMessage.trim()
      ? parsed.whatsAppFollowUpMessage.trim().slice(0, 1000)
      : fallback.whatsAppFollowUpMessage;
  const summary =
    typeof parsed.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 500)
      : fallback.summary;

  return {
    aiProvider: aiResult.provider,
    aiSimulated: aiResult.simulated,
    replyText,
    shouldEndCall,
    detectedOutcome,
    recommendedStage,
    scheduleFollowUp,
    followUpTitle,
    followUpOffsetHours,
    sendWhatsAppFollowUp,
    whatsAppFollowUpMessage,
    summary,
  };
}

export async function summarizeAiConversation(
  input: SummarizeAiConversationInput
): Promise<{
  aiProvider: AiCallingProviderUsed;
  aiSimulated: boolean;
  summary: string;
  detectedOutcome: AiCallOutcome;
  recommendedStage?: LeadStage;
  scheduleFollowUp: boolean;
  followUpTitle: string;
  whatsAppFollowUpMessage: string;
}> {
  const transcript = input.conversationHistory
    .map((t) => `${t.speaker}: ${t.text}`)
    .join("\n");
  const studentTurns = input.conversationHistory.filter((t) => t.speaker === "STUDENT");

  const fallbackSummary =
    studentTurns.length > 0
      ? `AI call completed with ${studentTurns.length} student response(s). Latest: "${studentTurns[studentTurns.length - 1].text}"`
      : `Outbound AI call completed for ${input.leadName} (${input.purpose}).`;

  const aiResult = await invokeAiJsonCompletion(
    "Summarize educational admissions phone call transcripts into JSON.",
    [
      "Return JSON with keys: summary (string), detectedOutcome (ANSWERED|INTERESTED|CALLBACK_REQUESTED|NOT_INTERESTED|COMPLETED), recommendedStage (optional LeadStage), scheduleFollowUp (boolean), followUpTitle (string), whatsAppFollowUpMessage (string).",
      `Institution: ${input.organizationName}`,
      `Student: ${input.leadName}`,
      `Stage: ${input.leadStage}`,
      `Purpose: ${input.purpose}`,
      `Transcript:\n${transcript || "(No speech captured)"}`,
    ].join("\n"),
    input.config
  );

  if (!aiResult.json) {
    return {
      aiProvider: "SIMULATED_AI",
      aiSimulated: true,
      summary: fallbackSummary,
      detectedOutcome: studentTurns.length > 0 ? "COMPLETED" : "ANSWERED",
      scheduleFollowUp: studentTurns.length === 0,
      followUpTitle: "Follow up after AI admission call",
      whatsAppFollowUpMessage: `Hi ${input.leadName}, thank you for connecting with ${input.organizationName} regarding ${input.purpose}.`,
    };
  }

  const p = aiResult.json;
  return {
    aiProvider: aiResult.provider,
    aiSimulated: aiResult.simulated,
    summary:
      typeof p.summary === "string" && p.summary.trim()
        ? p.summary.trim().slice(0, 600)
        : fallbackSummary,
    detectedOutcome: normalizeOutcome(p.detectedOutcome),
    recommendedStage: normalizeStage(p.recommendedStage),
    scheduleFollowUp:
      typeof p.scheduleFollowUp === "boolean" ? p.scheduleFollowUp : false,
    followUpTitle:
      typeof p.followUpTitle === "string" && p.followUpTitle.trim()
        ? p.followUpTitle.trim().slice(0, 120)
        : "Follow up after AI admission call",
    whatsAppFollowUpMessage:
      typeof p.whatsAppFollowUpMessage === "string" && p.whatsAppFollowUpMessage.trim()
        ? p.whatsAppFollowUpMessage.trim().slice(0, 1000)
        : `Hi ${input.leadName}, thank you for connecting with ${input.organizationName}.`,
  };
}
