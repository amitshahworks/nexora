/**
 * Fetches active organization message templates.
 */

import {
  useQuery,
} from "@tanstack/react-query";

import {
  getMessageTemplates,
} from "../api/getMessageTemplates";

export function useMessageTemplates() {
  return useQuery({
    queryKey: [
      "message-templates",
    ],

    queryFn:
      getMessageTemplates,

    select: (templates) =>
      templates.filter(
        (template) =>
          template.isActive &&
          template.channel ===
            "WHATSAPP"
      ),
  });
}