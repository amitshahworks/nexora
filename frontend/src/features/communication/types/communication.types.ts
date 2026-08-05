export type CommunicationChannel =
  | "WHATSAPP"
  | "VOICE";

export type CommunicationDirection =
  | "OUTBOUND"
  | "INBOUND";

export type CommunicationStatus =
  | "QUEUED"
  | "PROCESSING"
  | "SENT"
  | "DELIVERED"
  | "FAILED"
  | "CANCELLED";

export type CommunicationProvider =
  | "MOCK"
  | "META"
  | "TWILIO"
  | "EXOTEL";

export interface CommunicationUser {
  id: string;
  name: string;
  role: string;
}

export interface CommunicationProviderInfo {
  id: string;
  name: string;
  provider: CommunicationProvider;
  channel: CommunicationChannel;
}

export interface CommunicationLog {
  id: string;

  channel: CommunicationChannel;
  direction: CommunicationDirection;
  status: CommunicationStatus;

  provider: CommunicationProvider;
  providerReference: string | null;

  content: string | null;

  metadata:
    | Record<string, unknown>
    | null;

  errorMessage: string | null;

  sentAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;

  createdAt: string;
  updatedAt: string;

  user: CommunicationUser | null;

  communicationProvider:
    | CommunicationProviderInfo
    | null;
}