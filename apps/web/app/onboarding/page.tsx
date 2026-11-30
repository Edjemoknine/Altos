"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { authClient } from "@/auth/auth-client";
import { createOrganizationClient } from "@/auth/auth-orgs";
import { createOrganizationSchema } from "@/schemas/organizations";
import type { BillingInterval, PlanKey } from "@/types/billing";

function isPlanKey(value: string | null): value is PlanKey {
  return value === "starter" || value === "pro" || value === "enterprise";
}

function isBillingInterval(value: string | null): value is BillingInterval {
  return value === "monthly" || value === "yearly";
}

function getCheckoutUrl(
  organizationId: string,
  plan: string | null,
  interval: string | null,
) {
  if (
    !isPlanKey(plan) ||
    !isBillingInterval(interval) ||
    (plan === "enterprise" && interval !== "yearly")
  ) {
    return null;
  }

  const query = new URLSearchParams({
    organizationId,
    plan,
    interval,
  });

  return `/billing/checkout?${query.toString()}`;
}

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionQuery = authClient.useSession();
  const organizationsQuery = authClient.useListOrganizations();
  const activeOrganizationQuery = authClient.useActiveOrganization();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [selectingOrganizationId, setSelectingOrganizationId] = useState<
    string | null
  >(null);
  const [error, setError] = useState("");

  const plan = searchParams.get("plan");
  const interval = searchParams.get("interval");
  const queryString = searchParams.toString();
  const session = sessionQuery.data;
  const organizations = organizationsQuery.data ?? [];
  const isLoading =
    sessionQuery.isPending ||
    (Boolean(session) &&
      (organizationsQuery.isPending || activeOrganizationQuery.isPending));

  useEffect(() => {
    if (!sessionQuery.isPending && !sessionQuery.error && !session) {
      const callbackURL = `/onboarding${queryString ? `?${queryString}` : ""}`;
      router.replace(`/sign-in?callbackURL=${encodeURIComponent(callbackURL)}`);
      return;
    }

    const activeOrganization = activeOrganizationQuery.data;
    if (
      session &&
      !organizationsQuery.isPending &&
      !activeOrganizationQuery.isPending &&
      activeOrganization
    ) {
      router.replace(
        getCheckoutUrl(activeOrganization.id, plan, interval) ?? "/dashboard",
      );
    }

  }, [
    activeOrganizationQuery.data,
    activeOrganizationQuery.isPending,
    interval,
    organizationsQuery.isPending,
    plan,
    queryString,
    router,
    session,
    sessionQuery.error,
    sessionQuery.isPending,
  ]);

  async function selectExistingOrganization(organizationId: string) {
    setSelectingOrganizationId(organizationId);
    setError("");

    try {
      const result = await authClient.organization.setActive({
        organizationId,
      });

      if (result.error) {
        setError(
          result.error.message ?? "Unable to select this organization.",
        );
        return;
      }

      router.replace(
        getCheckoutUrl(organizationId, plan, interval) ?? "/dashboard",
      );
    } catch (selectionError) {
      setError(
        selectionError instanceof Error
          ? selectionError.message
          : "Unable to select this organization.",
      );
    } finally {
      setSelectingOrganizationId(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = createOrganizationSchema.safeParse({ name, slug });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          "Enter an organization name and URL slug.",
      );
      return;
    }

    setIsCreating(true);
    setError("");

    try {
      const organization = await createOrganizationClient(parsed.data);

      const activeResult = await authClient.organization.setActive({
        organizationId: organization.id,
      });

      if (activeResult.error) {
        throw new Error(
          activeResult.error.message ?? "Unable to activate your organization.",
        );
      }

      router.replace(
        getCheckoutUrl(organization.id, plan, interval) ?? "/dashboard",
      );
      router.refresh();
    } catch (creationError) {
      setError(
        creationError instanceof Error
          ? creationError.message
          : "Unable to create your organization. Please try again.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <p>Loading your workspace...</p>
      </main>
    );
  }

  if (sessionQuery.error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <p className="text-sm text-red-600" role="alert">
          Unable to load your account. Please try again.
        </p>
        <button
          className="rounded-md border px-4 py-2 text-sm font-medium"
          onClick={() => void sessionQuery.refetch()}
          type="button"
        >
          Retry
        </button>
      </main>
    );
  }

  if (!session) {
    return null;
  }

  if (organizationsQuery.error || activeOrganizationQuery.error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <p className="text-sm text-red-600" role="alert">
          Unable to load your organizations. Please try again.
        </p>
        <button
          className="rounded-md border px-4 py-2 text-sm font-medium"
          onClick={() => {
            void Promise.all([
              organizationsQuery.refetch(),
              activeOrganizationQuery.refetch(),
            ]);
          }}
          type="button"
        >
          Retry
        </button>
      </main>
    );
  }

  if (activeOrganizationQuery.data) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <p>Continuing to your workspace...</p>
      </main>
    );
  }

  if (organizations.length > 0) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <section className="w-full max-w-md space-y-5 rounded-2xl border bg-white p-6">
          <div>
            <h1 className="text-2xl font-semibold">Choose your organization</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Select the workspace you want to use for this plan.
            </p>
          </div>

          <div className="space-y-2">
            {organizations.map((organization) => (
              <button
                className="flex w-full items-center justify-between rounded-md border px-4 py-3 text-left text-sm font-medium disabled:opacity-50"
                disabled={selectingOrganizationId !== null}
                key={organization.id}
                onClick={() => void selectExistingOrganization(organization.id)}
                type="button"
              >
                {organization.name}
                <span className="text-xs text-muted-foreground">
                  {selectingOrganizationId === organization.id
                    ? "Selecting..."
                    : "Continue"}
                </span>
              </button>
            ))}
          </div>

          {error && (
            <p className="text-sm text-red-500" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-5">
        <div>
          <h1 className="text-2xl font-semibold">Create your organization</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Set up your workspace to start building AI support agents.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="organization-name">Organization name</label>
          <input
            id="organization-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Acme Inc."
            required
            className="w-full rounded-md border px-3 py-2"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="organization-slug">Organization URL slug</label>
          <input
            id="organization-slug"
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            placeholder="acme-inc"
            required
            className="w-full rounded-md border px-3 py-2"
          />
        </div>

        {error && (
          <p className="text-sm text-red-500" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isCreating}
          className="w-full rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50"
        >
          {isCreating ? "Creating workspace..." : "Continue"}
        </button>
      </form>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p>Loading your workspace...</p>
        </main>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
