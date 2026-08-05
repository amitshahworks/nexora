export type MessageTemplateCategory =
  | "WELCOME"
  | "FOLLOW_UP"
  | "DOCUMENT"
  | "PAYMENT"
  | "ADMISSION"
  | "CUSTOM";

export interface MessageTemplate {
  id: string;
  name: string;
  category: MessageTemplateCategory;
  channel: "WHATSAPP" | "VOICE";
  content: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;

  createdBy: {
    id: string;
    name: string;
    role: string;
  };
}