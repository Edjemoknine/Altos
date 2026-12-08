"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, X } from "lucide-react";

import { authClient } from "@/auth/auth-client";
import type { BillingInterval, PlanKey } from "@/types/billing";

type PlanSelection =
  | { kind: "subscription"; planKey: PlanKey; interval: BillingInterval }
  | { kind: "free" };

type PricingPlan = {
  key: PlanKey;
  name: string;
  description: string;
  features: { label: string; value: string }[];
};

const plans: PricingPlan[] = [
  {
    key: "starter",
    name: "Starter",
    description: "For small teams getting started with AI-powered support.",
    features: [
      { label: "AI agents", value: "2" },
      { label: "Knowledge sources", value: "Basic" },
      { label: "Website crawling", value: "Included" },
      { label: "AI conversations", value: "Limited" },
      { label: "Analytics", value: "Basic" },
      { label: "Support", value: "Community" },
    ],
  },
  {
    key: "pro",
    name: "Pro",
    description: "For growing teams that need more room to support customers.",
    features: [
      { label: "AI agents", value: "10" },
      { label: "Knowledge sources", value: "Advanced" },
      { label: "Website crawling", value: "Included" },
      { label: "AI conversations", value: "Higher limits" },
      { label: "Analytics", value: "Advanced" },
      { label: "Support", value: "Priority" },
    ],
  },
  {
    key: "enterprise",
    name: "Enterprise",
    description: "For organizations with custom support requirements.",
    features: [
      { label: "AI agents", value: "Unlimited" },
      { label: "Knowledge sources", value: "Advanced" },
      { label: "Website crawling", value: "Included" },
      { label: "AI conversations", value: "Custom limits" },
      { label: "Analytics", value: "Advanced" },
      { label: "Support", value: "Dedicated" },
    ],
  },
];

function getOnboardingUrl(selection: PlanSelection) {
  if (selection.kind === "free") {
    return "/onboarding";
  }

  const query = new URLSearchParams({
    plan: selection.planKey,
    interval: selection.interval,
  });

  return `/onboarding?${query.toString()}`;
}

function getCheckoutUrl(organizationId: string, selection: PlanSelection) {
  if (selection.kind === "free") {
    return "/dashboard";
  }

  const query = new URLSearchParams({
    organizationId,
    plan: selection.planKey,
    interval: selection.interval,
  });

  return `/billing/checkout?${query.toString()}`;
}

export function PricingSection() {
  const router = useRouter();
  const sessionQuery = authClient.useSession();
  const organizationsQuery = authClient.useListOrganizations();
  const activeOrganizationQuery = authClient.useActiveOrganization();
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [pendingSelection, setPendingSelection] =
    useState<PlanSelection | null>(null);
  const [switchingOrganizationId, setSwitchingOrganizationId] = useState<
    string | null
  >(null);
  const [interactionError, setInteractionError] = useState("");

  const session = sessionQuery.data;
  const organizations = organizationsQuery.data ?? [];
  const accountLoading =
    sessionQuery.isPending ||
    (Boolean(session) &&
      (organizationsQuery.isPending || activeOrganizationQuery.isPending));
  const accountError =
    sessionQuery.error ||
    (session && (organizationsQuery.error || activeOrganizationQuery.error));

  function chooseSelection(selection: PlanSelection) {
    setInteractionError("");

    if (accountLoading) {
      return;
    }

    if (accountError) {
      setInteractionError("Unable to load your account. Please try again.");
      return;
    }

    const onboardingUrl = getOnboardingUrl(selection);

    if (!session) {
      router.push(`/sign-up?callbackURL=${encodeURIComponent(onboardingUrl)}`);
      return;
    }

    if (organizations.length === 0) {
      router.push(onboardingUrl);
      return;
    }

    const activeOrganization = activeOrganizationQuery.data;

    if (activeOrganization) {
      router.push(getCheckoutUrl(activeOrganization.id, selection));
      return;
    }

    setPendingSelection(selection);
  }

  async function selectOrganization(organizationId: string) {
    if (!pendingSelection) {
      return;
    }

    setSwitchingOrganizationId(organizationId);
    setInteractionError("");

    try {
      const result = await authClient.organization.setActive({
        organizationId,
      });

      if (result.error) {
        setInteractionError(
          result.error.message ?? "Unable to select this organization.",
        );
        return;
      }

      router.push(getCheckoutUrl(organizationId, pendingSelection));
    } catch (error) {
      setInteractionError(
        error instanceof Error
          ? error.message
          : "Unable to select this organization.",
      );
    } finally {
      setSwitchingOrganizationId(null);
    }
  }

  const isPending = accountLoading || pendingSelection !== null;

  return (
    <section
      aria-labelledby="pricing-heading"
      className="scroll-mt-10 border-t border-[#e5e9e0] py-20 sm:py-28"
      id="pricing"
    >
      <div className="mx-auto max-w-3xl text-center">
        <span className="text-xs font-semibold tracking-[0.16em] text-[#547833] uppercase">
          Plans for every stage
        </span>
        <h2
          className="mt-4 font-heading text-3xl leading-tight font-semibold tracking-tight sm:text-4xl lg:text-5xl"
          id="pricing-heading"
        >
          Choose the right plan for your team.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[#657067]">
          Start with the capabilities you need today and choose a billing
          interval that works for your organization.
        </p>

        <div
          aria-label="Billing interval"
          className="mx-auto mt-8 inline-flex rounded-full border border-[#dfe5d9] bg-white p-1"
          role="group"
        >
          {(["monthly", "yearly"] as const).map((value) => (
            <button
              aria-pressed={interval === value}
              className={`min-w-28 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                interval === value
                  ? "bg-[#17221b] text-white"
                  : "text-[#657067] hover:text-[#17221b]"
              }`}
              key={value}
              onClick={() => setInterval(value)}
              type="button"
            >
              {value === "monthly" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-[#879087]">
          Exact prices are managed in Paddle and shown securely at checkout. No
          discount is advertised because display price amounts are not
          configured here.
        </p>
      </div>

      <div className="mt-12 grid items-stretch gap-5 md:grid-cols-3 lg:mt-16">
        {plans.map((plan) => {
          const enterpriseMonthly =
            plan.key === "enterprise" && interval === "monthly";

          return (
            <article
              className={`relative flex flex-col rounded-3xl border bg-white p-6 shadow-sm sm:p-7 ${
                plan.key === "pro"
                  ? "border-[#9aba72] shadow-xl shadow-[#273a20]/10 ring-1 ring-[#9aba72]"
                  : "border-[#e2e8de]"
              }`}
              key={plan.key}
            >
              {plan.key === "pro" && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#c5ef70] px-4 py-1 text-[10px] font-bold tracking-[0.12em] text-[#26351f] uppercase">
                  Recommended
                </span>
              )}

              <div>
                <h3 className="font-heading text-2xl font-semibold tracking-tight text-[#17221b]">
                  {plan.name}
                </h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-[#657067]">
                  {plan.description}
                </p>
              </div>

              <div className="mt-6 border-y border-[#edf0e9] py-5">
                <p className="text-lg font-semibold text-[#26332a]">
                  Price shown at checkout
                </p>
                <p className="mt-1 text-xs text-[#879087]">
                  {plan.key === "enterprise"
                    ? "Yearly billing only"
                    : `Billed ${interval}`}
                </p>
              </div>

              <ul className="mt-6 flex-1 space-y-3.5">
                {plan.features.map((feature) => (
                  <li
                    className="flex items-start gap-2.5 text-sm leading-5 text-[#526052]"
                    key={feature.label}
                  >
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-[#6b9148]"
                    />
                    <span>
                      <span className="font-medium text-[#344137]">
                        {feature.label}:
                      </span>{" "}
                      {feature.value}
                    </span>
                  </li>
                ))}
                <li className="flex items-start gap-2.5 text-sm leading-5 text-[#526052]">
                  {enterpriseMonthly ? (
                    <X
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-[#a0a89f]"
                    />
                  ) : (
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-[#6b9148]"
                    />
                  )}
                  <span>
                    <span className="font-medium text-[#344137]">Billing:</span>{" "}
                    {plan.key === "enterprise"
                      ? "Yearly only"
                      : "Monthly or yearly"}
                  </span>
                </li>
              </ul>

              <button
                aria-label={
                  enterpriseMonthly
                    ? "Enterprise is only available with yearly billing"
                    : `Choose ${plan.name}, billed ${
                        plan.key === "enterprise" ? "yearly" : interval
                      }`
                }
                className={`mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  plan.key === "pro"
                    ? "bg-[#17221b] text-white hover:bg-[#304536]"
                    : "border border-[#dfe5d9] bg-white text-[#27342b] hover:border-[#9aba72] hover:bg-[#f8faf5]"
                }`}
                disabled={
                  isPending ||
                  Boolean(accountError) ||
                  enterpriseMonthly ||
                  switchingOrganizationId !== null
                }
                onClick={() =>
                  chooseSelection({
                    kind: "subscription",
                    planKey: plan.key,
                    interval: plan.key === "enterprise" ? "yearly" : interval,
                  })
                }
                type="button"
              >
                {accountLoading
                  ? "Checking account..."
                  : enterpriseMonthly
                    ? "Yearly billing only"
                    : pendingSelection?.kind === "subscription" &&
                        pendingSelection.planKey === plan.key
                      ? "Select an organization"
                      : `Choose ${plan.name}`}
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </article>
          );
        })}
      </div>

      <div className="mx-auto mt-8 flex max-w-4xl flex-col items-start justify-between gap-5 rounded-2xl border border-[#e2e8de] bg-white p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <h3 className="text-base font-semibold text-[#26332a]">
            Want to start with the Free default plan?
          </h3>
          <p className="mt-1 text-sm leading-6 text-[#657067]">
            Create a workspace without starting a paid subscription or opening
            Paddle Checkout.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#e8f0dd] px-5 py-2.5 text-sm font-semibold text-[#38582b] transition hover:bg-[#dce9d0] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={
            isPending ||
            Boolean(accountError) ||
            switchingOrganizationId !== null
          }
          onClick={() => chooseSelection({ kind: "free" })}
          type="button"
        >
          {accountLoading
            ? "Checking account..."
            : pendingSelection?.kind === "free"
              ? "Select an organization"
              : "Start free"}
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </div>

      {accountError && (
        <p
          className="mx-auto mt-4 max-w-2xl text-center text-sm text-red-700"
          role="alert"
        >
          Unable to load your account. Please refresh and try again.
        </p>
      )}
      {interactionError && (
        <p
          className="mx-auto mt-4 max-w-2xl text-center text-sm text-red-700"
          role="alert"
        >
          {interactionError}
        </p>
      )}

      {pendingSelection && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101b15]/55 px-4 py-8"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setPendingSelection(null);
              setInteractionError("");
            }
          }}
        >
          <div
            aria-labelledby="organization-choice-heading"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-[#e2e8de] bg-white p-6 shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  className="text-lg font-semibold text-[#26332a]"
                  id="organization-choice-heading"
                >
                  Choose an organization
                </h3>
                <p className="mt-1 text-sm leading-6 text-[#657067]">
                  Select the workspace to continue with.
                </p>
              </div>
              <button
                aria-label="Close organization selection"
                className="rounded-full px-2 py-1 text-xl leading-none text-[#657067] hover:bg-[#f1f5ed] disabled:opacity-50"
                disabled={switchingOrganizationId !== null}
                onClick={() => {
                  setPendingSelection(null);
                  setInteractionError("");
                }}
                type="button"
              >
                ×
              </button>
            </div>

            <div className="mt-5 space-y-2">
              {organizations.map((organization) => (
                <button
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-[#e2e8de] px-4 py-3 text-left text-sm font-medium text-[#344137] transition hover:border-[#9aba72] hover:bg-[#f8faf5] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={switchingOrganizationId !== null}
                  key={organization.id}
                  onClick={() => void selectOrganization(organization.id)}
                  type="button"
                >
                  <span>{organization.name}</span>
                  <span className="text-xs text-[#879087]">
                    {switchingOrganizationId === organization.id
                      ? "Selecting..."
                      : "Continue"}
                  </span>
                </button>
              ))}
            </div>

            {interactionError && (
              <p className="mt-4 text-sm text-red-700" role="alert">
                {interactionError}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
