import { getSubscription } from "@/services/billing/billing.service";
import { useQuery } from "@tanstack/react-query";

type UseSubscriptionParams = {
  organizationId: string | undefined;
};

export function useSubscription({ organizationId }: UseSubscriptionParams) {
  return useQuery({
    queryKey: ["billing", "subscription", organizationId],
    queryFn: () => {
      if (!organizationId) {
        throw new Error("Organization ID is required.");
      }

      return getSubscription(organizationId);
    },
    enabled: Boolean(organizationId),
    staleTime: 30_000,
  });
}
