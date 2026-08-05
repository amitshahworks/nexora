/**
 * Resolves the correct communication provider adapter.
 *
 * Business services should use this factory instead of instantiating provider
 * implementations directly.
 */

import {
  CommunicationProviderType,
} from "@prisma/client";

import type {
  CommunicationProviderAdapter,
} from "./communication-provider.interface";

import {
  MockCommunicationProvider,
} from "./providers/mock-communication.provider";

export class CommunicationProviderFactory {
  static create(
    provider:
      CommunicationProviderType
  ): CommunicationProviderAdapter {
    switch (provider) {
      case CommunicationProviderType.MOCK:
        return new MockCommunicationProvider();

      case CommunicationProviderType.META:
      case CommunicationProviderType.TWILIO:
      case CommunicationProviderType.EXOTEL:
        throw new Error(
          `${provider} communication provider is not implemented yet`
        );

      default:
        throw new Error(
          "Unsupported communication provider"
        );
    }
  }
}