import { CommunicationStatus } from "@prisma/client";

import type { CommunicationProviderAdapter } from "../communication-provider.interface";
import type {
  CommunicationProviderResult,
  InitiateCallInput,
  SendMessageInput,
} from "../communication.types";

export class MockCommunicationProvider
  implements CommunicationProviderAdapter
{
  async sendMessage(
    input: SendMessageInput
  ): Promise<CommunicationProviderResult> {
    const providerReference = `mock-message-${crypto.randomUUID()}`;

    // Log only non-PII metadata in mock mode.
    console.info("Mock WhatsApp message simulated", {
      providerReference,
    });

    return {
      providerReference,
      status: CommunicationStatus.SENT,
      metadata: {
        simulated: true,
        recipient: input.to,
      },
    };
  }

  async initiateCall(
    input: InitiateCallInput
  ): Promise<CommunicationProviderResult> {
    const providerReference = `mock-call-${crypto.randomUUID()}`;

    console.info("Mock voice call simulated", {
      providerReference,
    });

    return {
      providerReference,
      status: CommunicationStatus.PROCESSING,
      metadata: {
        simulated: true,
        recipient: input.to,
        purpose: input.purpose ?? null,
      },
    };
  }
}
