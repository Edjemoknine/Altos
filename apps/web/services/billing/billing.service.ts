import axios from "axios";

import type {
  CreateCheckoutInput,
  CreateCheckoutResponse,
} from "@/types/billing";
import { api, API_URL } from "../api";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data?: T;
};

function getErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<ApiResponse<unknown>>(error)) {
    return error.response?.data.message ?? error.message ?? fallback;
  }

  return error instanceof Error ? error.message : fallback;
}

function requireApiUrl() {
  if (!API_URL) {
    throw new Error("API URL is not configured.");
  }
}

export async function createCheckout(
  input: CreateCheckoutInput,
): Promise<CreateCheckoutResponse> {
  requireApiUrl();

  try {
    const response = await api.post<ApiResponse<CreateCheckoutResponse>>(
      `/api/billing/${encodeURIComponent(input.organizationId)}/checkout`,
      {
        planKey: input.planKey,
        interval: input.interval,
      },
    );

    const result = response.data;

    if (!result.success || !result.data?.transactionId) {
      throw new Error(result.message ?? "Unable to create checkout.");
    }

    return result.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(error, "Unable to create checkout. Please try again."),
    );
  }
}
