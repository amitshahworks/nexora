import { LeadStage, LeadStatus } from "@prisma/client";

export type AiCallingProviderUsed = "OPENAI" | "GEMINI" | "SIMULATED_AI";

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

function buildSimulatedAiPlan(
  input: GenerateAiAdmissionCallInput
): AiAdmissionCallPlan {
  const guidance = defaultStageGuidance(input.leadStage);
  const latestNote = input.recentNotes[0]
    ? ` Previous enquiry context: ${input.recentNotes[0]}.`
    : "";
  const openingGreeting = `Hello ${input.leadName}, this is the AI Admissions Assistant calling on behalf of ${input.counselorName} at ${input.organizationName}.`;
  const script = `${openingGreeting} I am calling regarding ${input.purpose}. Our goal today is to ${guidance.focus}.${latestNote} Please let me know your preferred schedule or if you would like a counselor callback.`;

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

function buildLlmPrompt(input: GenerateAiAdmissionCallInput): string {
  const guidance = defaultStageGuidance(input.leadStage);
  const notesSummary =
    input.recentNotes.length > 0 ? input.recentNotes.join(" | ") : "None";

  return [
    "You are an AI admissions counselor assistant for an educational institution CRM.",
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
}

function parseAiJsonResponse(
  rawText: string,
  fallback: AiAdmissionCallPlan,
  provider: "OPENAI" | "GEMINI"
): AiAdmissionCallPlan {
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "");
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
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
      aiProvider: provider,
      aiSimulated: false,
      openingGreeting,
      script,
      talkingPoints: talkingPoints.length > 0 ? talkingPoints : fallback.talkingPoints,
      suggestedFollowUpAction,
      recommendedStage: fallback.recommendedStage,
    };
  } catch {
    return {
      ...fallback,
      aiProvider: provider,
      aiSimulated: false,
      script: rawText.trim().slice(0, 1200) || fallback.script,
    };
  }
}

export async function generateAiAdmissionCallPlan(
  input: GenerateAiAdmissionCallInput
): Promise<AiAdmissionCallPlan> {
  const fallback = buildSimulatedAiPlan(input);
  const openAiKey = getStringConfig(input.config, "openaiApiKey", "OPENAI_API_KEY");
  const geminiKey = getStringConfig(input.config, "geminiApiKey", "GEMINI_API_KEY");
  const prompt = buildLlmPrompt(input);

  if (openAiKey) {
    const model =
      getStringConfig(input.config, "aiModel", "OPENAI_MODEL") || "gpt-4o-mini";
    try {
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
            {
              role: "system",
              content:
                "Generate concise, polite educational admissions phone call scripts in JSON.",
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          return parseAiJsonResponse(content, fallback, "OPENAI");
        }
      }
    } catch {
      // Fall back to Gemini or simulated AI call plan if network/provider call fails.
    }
  }

  if (geminiKey) {
    const model =
      getStringConfig(input.config, "aiModel", "GEMINI_MODEL") ||
      "gemini-2.0-flash";
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (response.ok) {
        const data = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (content) {
          return parseAiJsonResponse(content, fallback, "GEMINI");
        }
      }
    } catch {
      // Fall back to deterministic simulated AI plan cleanly.
    }
  }

  return fallback;
}
