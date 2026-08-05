export interface TemplateVariableContext {
  leadName: string;
  leadPhone: string;
  organizationName: string;
  counselorName: string;
}

const VARIABLE_PATTERN =
  /{{\s*(leadName|leadPhone|organizationName|counselorName)\s*}}/g;

export function resolveTemplateVariables(
  content: string,
  context: TemplateVariableContext
) {
  return content.replace(
    VARIABLE_PATTERN,
    (
      _match,
      variable:
        keyof TemplateVariableContext
    ) =>
      context[variable] ??
      ""
  );
}