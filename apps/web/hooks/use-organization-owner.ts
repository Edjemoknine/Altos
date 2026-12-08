import { useQuery } from "@tanstack/react-query";
import { getOrganizationOwner } from "@/services/organization.service";

export function useOrganizationOwner(organizationId: string | undefined) {
  return useQuery({
    queryKey: ["organization-owner", organizationId],
    queryFn: () => {
      if (!organizationId) {
        throw new Error("Organization ID is required.");
      }

      return getOrganizationOwner(organizationId);
    },
    enabled: Boolean(organizationId),
  });
}
