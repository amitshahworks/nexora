import { AxiosError } from "axios";

interface ApiErrorBody {
  message?: string;
  code?: string;
  errors?: Record<string, string[] | undefined>;
}

export function getApiErrorCode(error: unknown): string | undefined {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiErrorBody | undefined;
    return typeof data?.code === "string" ? data.code : undefined;
  }
  return undefined;
}

export function isSubscriptionRestrictedError(error: unknown): boolean {
  const code = getApiErrorCode(error);
  return (
    code === "FEATURE_NOT_AVAILABLE" ||
    code === "PLAN_LIMIT_REACHED" ||
    code === "TEST_MODE_BLOCKED_IN_PRODUCTION"
  );
}

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong"
): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiErrorBody | undefined;
    if (data?.errors) {
      const firstFieldError = Object.values(data.errors)
        .flat()
        .find((item): item is string => Boolean(item));
      if (firstFieldError) {
        return firstFieldError;
      }
    }
    if (typeof data?.message === "string" && data.message.trim()) {
      return data.message;
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallback;
}
