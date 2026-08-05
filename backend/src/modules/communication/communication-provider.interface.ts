import type {
  CommunicationProviderResult,
  InitiateCallInput,
  SendMessageInput,
} from "./communication.types";

export interface CommunicationProviderAdapter {
  sendMessage(
    input: SendMessageInput
  ): Promise<CommunicationProviderResult>;

  initiateCall(
    input: InitiateCallInput
  ): Promise<CommunicationProviderResult>;
}