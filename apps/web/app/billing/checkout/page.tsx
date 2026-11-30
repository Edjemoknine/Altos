"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { initializePaddle, type PaddleEventData } from "@paddle/paddle-js";

import { authClient } from "@/auth/auth-client";
import type { BillingInterval, PlanKey } from "@/types/billing";
import { createCheckout } from "@/services/billing/billing.service";

// Paddle must only be initialized once in this browser page.
let paddlePromise: ReturnType<typeof initializePaddle> | null = null;

let paddleEventHandler: ((event: PaddleEventData) => void) | undefined;

async function getPaddle(eventHandler: (event: PaddleEventData) => void) {
  paddleEventHandler = eventHandler;

  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
  const environment = process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;

  if (!token) {
    throw new Error("Paddle client-side token is not configured.");
  }

  if (!paddlePromise) {
    paddlePromise = initializePaddle({
      token,
      ...(environment === "sandbox" ? { environment: "sandbox" as const } : {}),
      eventCallback: (event) => {
        paddleEventHandler?.(event);
      },
    }).catch((error) => {
      paddlePromise = null;
      throw error;
    });
  }

  const paddle = await paddlePromise;

  if (!paddle) {
    throw new Error("Unable to initialize Paddle.");
  }

  return paddle;
}

const plans: Record<PlanKey, string> = {
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
};

const intervals: Record<BillingInterval, string> = {
  monthly: "Monthly billing",
  yearly: "Yearly billing",
};

function isPlanKey(value: string | null): value is PlanKey {
  return value === "starter" || value === "pro" || value === "enterprise";
}

function isBillingInterval(value: string | null): value is BillingInterval {
  return value === "monthly" || value === "yearly";
}

type CheckoutStatus =
  "idle" | "opening" | "open" | "closed" | "completed" | "error";

function CheckoutContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { data: session, isPending: isSessionPending } =
    authClient.useSession();

  const { data: activeOrganization, isPending: isOrganizationPending } =
    authClient.useActiveOrganization();

  const planParam = searchParams.get("plan");
  const intervalParam = searchParams.get("interval");
  const requestedOrganizationId = searchParams.get("organizationId");

  const validPlan = isPlanKey(planParam);
  const validInterval = isBillingInterval(intervalParam);

  const organizationId = requestedOrganizationId ?? activeOrganization?.id;

  const organizationMismatch = Boolean(
    requestedOrganizationId &&
    activeOrganization &&
    requestedOrganizationId !== activeOrganization.id,
  );

  const [status, setStatus] = useState<CheckoutStatus>("idle");
  const [error, setError] = useState("");

  const isLoading = isSessionPending || isOrganizationPending;

  useEffect(() => {
    if (!isSessionPending && !session) {
      const callbackURL = `${pathname}?${searchParams.toString()}`;

      router.replace(`/sign-in?callbackURL=${encodeURIComponent(callbackURL)}`);
    }
  }, [isSessionPending, session, pathname, searchParams, router]);

  function handlePaddleEvent(event: PaddleEventData) {
    switch (event.name) {
      case "checkout.completed":
        setStatus("completed");
        break;

      case "checkout.closed":
        setStatus((current) => (current === "completed" ? current : "closed"));
        break;

      case "checkout.error":
        setError("Paddle encountered an error during checkout.");
        setStatus("error");
        break;
    }
  }

  async function handleCheckout() {
    if (!validPlan || !validInterval || !organizationId) {
      setError("Invalid checkout information.");
      return;
    }

    if (organizationMismatch) {
      setError(
        "The selected organization does not match your active workspace.",
      );
      return;
    }

    setStatus("opening");
    setError("");

    try {
      // Initialize Paddle.
      const paddle = await getPaddle(handlePaddleEvent);

      // Create the transaction through our backend.
      const { transactionId } = await createCheckout({
        organizationId,
        planKey: planParam,
        interval: intervalParam,
      });

      // Open checkout for the server-created transaction.
      setStatus("open");

      paddle.Checkout.open({
        transactionId,
      });
    } catch (checkoutError) {
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Unable to start checkout.",
      );

      setStatus("error");
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p>Loading checkout...</p>
      </main>
    );
  }

  if (!session) {
    return null;
  }

  if (!validPlan || !validInterval) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold">Invalid checkout</h1>
          <p className="mt-2 text-muted-foreground">
            The selected plan or billing interval is invalid.
          </p>
          <button
            onClick={() => router.push("/")}
            className="mt-6 rounded-md bg-primary px-5 py-2 text-primary-foreground"
          >
            Back to pricing
          </button>
        </div>
      </main>
    );
  }

  if (!activeOrganization || !organizationId || organizationMismatch) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold">Organization required</h1>
          <p className="mt-2 text-muted-foreground">
            Select the organization you want to subscribe with before
            continuing.
          </p>
          <button
            onClick={() => router.push("/dashboard")}
            className="mt-6 rounded-md bg-primary px-5 py-2 text-primary-foreground"
          >
            Go to dashboard
          </button>
        </div>
      </main>
    );
  }

  if (status === "completed") {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold">Payment completed</h1>
          <p className="mt-3 text-muted-foreground">
            Your payment was submitted successfully. We're waiting for
            confirmation from our billing system before activating your plan.
          </p>
          <button
            onClick={() => router.replace("/dashboard")}
            className="mt-6 rounded-md bg-primary px-5 py-2 text-primary-foreground"
          >
            Go to dashboard
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg space-y-6 rounded-xl border p-6">
        <div>
          <h1 className="text-2xl font-semibold">Complete your subscription</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Review your selection before continuing to Paddle Checkout.
          </p>
        </div>

        <div className="space-y-4 rounded-lg bg-muted/50 p-4">
          <div>
            <p className="text-sm text-muted-foreground">Organization</p>
            <p className="font-medium">{activeOrganization.name}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Selected plan</p>
            <p className="font-medium">{plans[planParam]}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Billing interval</p>
            <p className="font-medium">{intervals[intervalParam]}</p>
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-500" role="alert">
            {error}
          </p>
        )}

        {status === "closed" && (
          <p className="text-sm text-muted-foreground">
            Checkout was closed. You can try again whenever you're ready.
          </p>
        )}

        <button
          onClick={handleCheckout}
          disabled={status === "opening" || status === "open"}
          className="w-full rounded-md bg-primary px-5 py-3 font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "opening"
            ? "Preparing checkout..."
            : status === "open"
              ? "Checkout is open..."
              : "Continue to payment"}
        </button>

        <p className="text-center text-xs text-muted-foreground">
          Payments are securely processed by Paddle.
        </p>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p>Loading checkout...</p>
        </main>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
