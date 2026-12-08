/**
 * Resolves the correct communication provider adapter.
 *
 * Business services should use this factory instead of instantiating provider
 * implementations directly.
 */

import { CommunicationProviderType } from "@prisma/client";

import type { CommunicationProviderAdapter } from "./communication-provider.interface";
import { MockCommunicationProvider } from "./providers/mock-communication.provider";
import { MetaWhatsAppProvider } from "./providers/meta-whatsapp.provider";
import { TwilioCommunicationProvider } from "./providers/twilio-communication.provider";

export class CommunicationProviderFactory {
  static create(
    provider: CommunicationProviderType
  ): CommunicationProviderAdapter {
    switch (provider) {
      case CommunicationProviderType.MOCK:
        return new MockCommunicationProvider();

      case CommunicationProviderType.META:
        return new MetaWhatsAppProvider();

      case CommunicationProviderType.TWILIO:
        return new TwilioCommunicationProvider();

      case CommunicationProviderType.EXOTEL:
        throw new Error(
          "EXOTEL communication provider adapter is not implemented"
        );

      default:
        throw new Error("Unsupported communication provider");
    }
  }
}
