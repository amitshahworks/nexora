import {
  CommunicationChannel,
  CommunicationProviderType,
  CommunicationStatus,
} from "@prisma/client";

export interface SendMessageInput {
  to: string;
  content: string;
  config?: Record<string, unknown>;
}

export interface InitiateCallInput {
  to: string;
  purpose?: string;
  twimlUrl?: string;
  statusCallbackUrl?: string;
  config?: Record<string, unknown>;
}

export interface CommunicationProviderResult {
  providerReference: string;
  status: CommunicationStatus;
  metadata?: Record<
    string,
    unknown
  >;
}

export interface CommunicationProviderContext {
  id: string;
  organizationId: string;
  name: string;
  channel: CommunicationChannel;
  provider: CommunicationProviderType;
}