import {
  CommunicationStatus,
} from "@prisma/client";

import type {
  CommunicationProviderAdapter,
} from "../communication-provider.interface";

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
    const providerReference =
      `mock-message-${crypto.randomUUID()}`;

    console.log(
      "Mock WhatsApp message sent",
      {
        to: input.to,
        content:
          input.content,
        providerReference,
      }
    );

    return {
      providerReference,
      status:
        CommunicationStatus.SENT,
      metadata: {
        simulated: true,
        recipient:
          input.to,
      },
    };
  }

  async initiateCall(
    input: InitiateCallInput
  ): Promise<CommunicationProviderResult> {
    const providerReference =
      `mock-call-${crypto.randomUUID()}`;

    console.log(
      "Mock voice call initiated",
      {
        to: input.to,
        purpose:
          input.purpose,
        providerReference,
      }
    );

    return {
      providerReference,
      status:
        CommunicationStatus.PROCESSING,
      metadata: {
        simulated: true,
        recipient:
          input.to,
        purpose:
          input.purpose ??
          null,
      },
    };
  }
}