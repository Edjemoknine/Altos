"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Badge } from "@repo/ui/components/badge";
import { Input } from "@repo/ui/components/input";
import {
  BadgeCheck,
  CreditCard,
  LockKeyhole,
  Mail,
  Upload,
  UserRound,
} from "lucide-react";
import {
  avatarFileSchema,
  passwordChangeSchema,
  profileSchema,
} from "@/schemas/profile";
import type {
  PasswordChangeFormValues,
  ProfileFormValues,
} from "@/types/profile";
import {
  Field,
  inputClassName,
  PageHeading,
  Panel,
  PanelHeading,
  PrimaryButton,
  SecondaryButton,
} from "../../_components/dashboard-ui";
import { useSubscription } from "@/hooks/use-subscription";
import { useOrganizationOwner } from "@/hooks/use-organization-owner";
import { authClient } from "@/auth/auth-client";
import { useAnalytics } from "@/services/analytics/analytics.service";
import { useRouter } from "next/navigation";
import { PLAN_CONFIGS, DEFAULT_PLAN, type PlanKey } from "@repo/shared";
import { uploadUserAvatar } from "@/services/user/user.service";
function isPlanKey(value: unknown): value is PlanKey {
  return (
    value === "free" ||
    value === "starter" ||
    value === "pro" ||
    value === "enterprise"
  );
}
export default function SettingsPage() {
  const router = useRouter();
  const activeOrganizationQuery = authClient.useActiveOrganization();
  const organizationId = activeOrganizationQuery.data?.id;
  const organizationOwnerQuery = useOrganizationOwner(organizationId);
  const subscriptionQuery = useSubscription({
    organizationId,
  });
  const subscription = subscriptionQuery.data;
  const analyticsQuery = useAnalytics({
    organizationId,
    period: "this_month",
    limit: 20,
  });
  const analytics = analyticsQuery.data?.pages[0];
  const planKey: PlanKey = isPlanKey(subscription?.planKey)
    ? subscription.planKey
    : "free";
  const planDetails = PLAN_CONFIGS[planKey] ?? DEFAULT_PLAN;
  const monthlyUsage = analytics?.monthlyUsage;
  const consumedTokens = monthlyUsage?.consumedTokens ?? 0;
  const tokenLimit = monthlyUsage?.tokenLimit ?? planDetails.monthlyTokenLimit;
  const agentLimit = planDetails.limits.maxAgents;
  const fileLimit = planDetails.limits.maxFiles;
  const hasOrganization = Boolean(organizationId);
  const isLoading =
    activeOrganizationQuery.isPending ||
    (hasOrganization &&
      (subscriptionQuery.isPending || analyticsQuery.isPending));

  const hasError =
    activeOrganizationQuery.error ||
    (hasOrganization && (subscriptionQuery.isError || analyticsQuery.isError));
  const formatLimit = (value: number | null) =>
    value === null ? "Unlimited" : value.toLocaleString();

  const formatTokens = (value: number) => value.toLocaleString();

  const formatDate = (value: string | null | undefined) =>
    value
      ? new Date(value).toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : null;
  //****************************************************************************************** */
  const sessionQuery = authClient.useSession();
  const currentUser = sessionQuery.data?.user;
  const [profileName, setProfileName] = useState("");

  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name ?? "");
    }
  }, [currentUser]);
  const [profileNotice, setProfileNotice] = useState("");
  const [profileError, setProfileError] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [avatarName, setAvatarName] = useState("");
  const [avatarError, setAvatarError] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!currentUser) {
      setProfileError(true);
      setProfileNotice("Unable to load your account information.");
      return;
    }

    const result = profileSchema.safeParse({
      name: profileName,
      email: currentUser.email,
    });

    if (!result.success) {
      setProfileError(true);
      setProfileNotice(
        result.error.issues[0]?.message ?? "Unable to save profile changes.",
      );
      return;
    }

    setIsSavingProfile(true);
    setProfileError(false);
    setProfileNotice("");

    try {
      const { error } = await authClient.updateUser({
        name: result.data.name,
      });

      if (error) {
        setProfileError(true);
        setProfileNotice(error.message ?? "Unable to update your profile.");
        return;
      }

      setProfileNotice("Your profile has been updated successfully.");
    } catch {
      setProfileError(true);
      setProfileNotice("Something went wrong. Please try again.");
    } finally {
      setIsSavingProfile(false);
    }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);

    const values: PasswordChangeFormValues = {
      currentPassword: String(form.get("current-password") ?? ""),
      newPassword: String(form.get("new-password") ?? ""),
      confirmPassword: String(form.get("confirm-password") ?? ""),
    };

    const result = passwordChangeSchema.safeParse(values);

    if (!result.success) {
      setPasswordError(true);

      const mismatch = result.error.issues.find(
        (issue) => issue.path[0] === "confirmPassword",
      );

      setPasswordNotice(
        mismatch?.message ??
          result.error.issues[0]?.message ??
          "Unable to update your password.",
      );

      return;
    }

    setPasswordError(false);
    setPasswordNotice("");

    try {
      const { error } = await authClient.changePassword({
        currentPassword: result.data.currentPassword,
        newPassword: result.data.newPassword,
        revokeOtherSessions: true,
      });

      if (error) {
        setPasswordError(true);
        setPasswordNotice(error.message ?? "Unable to update your password.");
        return;
      }

      setPasswordNotice("Your password has been updated successfully.");
      event.currentTarget.reset();
    } catch {
      setPasswordError(true);
      setPasswordNotice("Something went wrong. Please try again.");
    }
  }

  async function selectAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    const result = avatarFileSchema.safeParse(file);

    if (!result.success) {
      setAvatarError(true);
      setAvatarName(result.error.issues[0]?.message ?? "Choose a valid image.");
      event.target.value = "";
      return;
    }

    setAvatarError(false);
    setAvatarName("Uploading avatar...");

    try {
      await uploadUserAvatar(file);

      // Refresh the Better Auth session so the new image is displayed.
      await authClient.getSession();

      setAvatarName("Avatar updated successfully.");
    } catch (error) {
      setAvatarError(true);
      setAvatarName(
        error instanceof Error ? error.message : "Unable to upload avatar.",
      );
    } finally {
      event.target.value = "";
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="Workspace preferences"
        title="Account settings"
        description="Manage your profile, security, and subscription."
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(310px,0.7fr)]">
        <div className="space-y-5">
          <Panel className="overflow-hidden">
            <PanelHeading
              title="Profile"
              description="Update the personal information on your account."
            />
            <form className="space-y-5 p-5 sm:p-6" onSubmit={saveProfile}>
              <div className="flex items-center gap-4">
                <span className="flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-[#dce9d0] text-sm font-semibold text-[#42613b]">
                  {currentUser?.image ? (
                    <img
                      alt="Profile avatar"
                      className="size-full object-cover"
                      src={currentUser.image}
                    />
                  ) : (
                    currentUser?.name
                      ?.split(" ")
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase() || "?"
                  )}
                </span>

                <div>
                  <Input
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={selectAvatar}
                    ref={avatarInput}
                    type="file"
                  />

                  <SecondaryButton
                    onClick={() => avatarInput.current?.click()}
                    type="button"
                  >
                    <Upload aria-hidden="true" className="size-3.5" />
                    Upload avatar
                  </SecondaryButton>

                  <p
                    aria-live="polite"
                    className={`mt-1.5 text-[10px] ${
                      avatarError ? "text-[#b75d47]" : "text-[#929b90]"
                    }`}
                  >
                    {avatarName || "JPG, PNG or WebP. 2 MB max."}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="profile-name" label="Full name">
                  <Input
                    autoComplete="name"
                    className={inputClassName}
                    id="profile-name"
                    name="name"
                    onChange={(event) => setProfileName(event.target.value)}
                    required
                    value={profileName}
                    disabled={sessionQuery.isPending}
                  />
                </Field>

                <Field id="profile-email" label="Email address">
                  <div className="relative">
                    <Input
                      autoComplete="email"
                      className={`${inputClassName} pr-28`}
                      id="profile-email"
                      name="email"
                      readOnly
                      value={currentUser?.email ?? ""}
                      disabled={sessionQuery.isPending}
                      type="email"
                    />

                    {currentUser?.emailVerified && (
                      <Badge className="absolute right-2 top-1/2 h-auto -translate-y-1/2 gap-1 rounded-full border-0 bg-[#eff5e9] px-2 py-1 text-[9px] font-semibold text-[#66834e]">
                        <BadgeCheck aria-hidden="true" className="size-3" />
                        Verified
                      </Badge>
                    )}
                  </div>
                </Field>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eff1ec] pt-4">
                <p
                  aria-live="polite"
                  className={`text-xs ${
                    profileError ? "text-[#b75d47]" : "text-[#5f7e49]"
                  }`}
                >
                  {profileNotice}
                </p>

                <PrimaryButton
                  type="submit"
                  disabled={isSavingProfile || sessionQuery.isPending}
                >
                  {isSavingProfile ? "Saving..." : "Save changes"}
                </PrimaryButton>
              </div>
            </form>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeading
              title="Security"
              description="Choose a strong password to keep your account secure."
            />
            <form className="space-y-4 p-5 sm:p-6" onSubmit={changePassword}>
              <Field id="current-password" label="Current password">
                <Input
                  autoComplete="current-password"
                  className={inputClassName}
                  id="current-password"
                  name="current-password"
                  placeholder="Enter current password"
                  required
                  type="password"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="new-password"
                  label="New password"
                  hint="At least 8 characters."
                >
                  <Input
                    autoComplete="new-password"
                    className={inputClassName}
                    id="new-password"
                    minLength={8}
                    name="new-password"
                    placeholder="New password"
                    required
                    type="password"
                  />
                </Field>
                <Field id="confirm-password" label="Confirm new password">
                  <Input
                    autoComplete="new-password"
                    className={inputClassName}
                    id="confirm-password"
                    minLength={8}
                    name="confirm-password"
                    placeholder="Repeat new password"
                    required
                    type="password"
                  />
                </Field>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eff1ec] pt-4">
                <p
                  aria-live="polite"
                  className={`text-xs ${passwordError ? "text-[#b75d47]" : "text-[#5f7e49]"}`}
                >
                  {passwordNotice}
                </p>
                <SecondaryButton type="submit">
                  <LockKeyhole aria-hidden="true" className="size-3.5" /> Update
                  password
                </SecondaryButton>
              </div>
            </form>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel className="overflow-hidden">
            <PanelHeading
              title="Plan & subscription"
              description="Your current workspace plan."
            />

            <div className="p-5 sm:p-6">
              {isLoading ? (
                <div className="space-y-4 animate-pulse">
                  <div className="h-5 w-24 rounded bg-[#eff1ec]" />
                  <div className="h-8 w-32 rounded bg-[#eff1ec]" />
                  <div className="h-4 w-48 rounded bg-[#eff1ec]" />
                  <div className="h-px bg-[#eff1ec]" />
                  <div className="h-4 w-full rounded bg-[#eff1ec]" />
                  <div className="h-4 w-3/4 rounded bg-[#eff1ec]" />
                </div>
              ) : hasError ? (
                <div>
                  <p className="text-sm text-red-600">
                    Unable to load your subscription information.
                  </p>

                  <button
                    className="mt-3 text-xs font-semibold text-[#64804b]"
                    onClick={() => {
                      void subscriptionQuery.refetch();
                      void analyticsQuery.refetch();
                    }}
                    type="button"
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge className="h-auto gap-1.5 rounded-full border-0 bg-[#eff5e9] px-2.5 py-1 text-[10px] font-semibold text-[#64804b]">
                        <span className="size-1.5 rounded-full bg-[#8ab45e]" />
                        Current plan
                      </Badge>

                      <h2 className="mt-3 font-heading text-2xl font-semibold capitalize text-[#26332a]">
                        {planDetails.name}
                      </h2>

                      <p className="mt-1 text-xs text-[#849084]">
                        {planKey === "free"
                          ? "For trying out Altos"
                          : `${subscription?.billingInterval ?? "Subscription"} billing`}
                      </p>
                    </div>

                    <span className="flex size-10 items-center justify-center rounded-xl bg-[#f1f5ed] text-[#64804b]">
                      <CreditCard aria-hidden="true" className="size-5" />
                    </span>
                  </div>

                  {subscription && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Badge className="capitalize">
                        {subscription.status.replace("_", " ")}
                      </Badge>

                      {subscription.cancelAtPeriodEnd && (
                        <Badge className="border-amber-200 bg-amber-50 text-amber-700">
                          Cancels at period end
                        </Badge>
                      )}
                    </div>
                  )}

                  <div className="my-5 border-t border-[#eff1ec]" />

                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#647064]">
                          Monthly AI usage
                        </span>

                        <span className="font-semibold text-[#26332a]">
                          {formatTokens(consumedTokens)}
                          {" / "}
                          {tokenLimit === null
                            ? "Unlimited"
                            : formatTokens(tokenLimit)}
                        </span>
                      </div>

                      {tokenLimit !== null && tokenLimit > 0 && (
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eff1ec]">
                          <div
                            className="h-full rounded-full bg-[#8ab45e]"
                            style={{
                              width: `${Math.min(
                                (consumedTokens / tokenLimit) * 100,
                                100,
                              )}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <ul className="space-y-3 text-xs text-[#647064]">
                      <li className="flex items-center justify-between">
                        <span>AI agents</span>
                        <span className="font-semibold text-[#344137]">
                          {formatLimit(agentLimit)}
                        </span>
                      </li>

                      <li className="flex items-center justify-between">
                        <span>Knowledge files</span>
                        <span className="font-semibold text-[#344137]">
                          {formatLimit(fileLimit)}
                        </span>
                      </li>

                      <li className="flex items-center justify-between">
                        <span>Website crawling</span>
                        <span className="font-semibold text-[#344137]">
                          {planDetails.limits.allowWebsiteCrawling
                            ? "Included"
                            : "Not included"}
                        </span>
                      </li>

                      <li className="flex items-center justify-between">
                        <span>Text sources</span>
                        <span className="font-semibold text-[#344137]">
                          {planDetails.limits.allowTextSources
                            ? "Included"
                            : "Not included"}
                        </span>
                      </li>
                    </ul>
                  </div>

                  {subscription?.currentPeriodEnd && (
                    <p className="mt-4 text-[10px] text-[#849084]">
                      {subscription.cancelAtPeriodEnd
                        ? "Access until"
                        : "Next billing period ends"}{" "}
                      {formatDate(subscription.currentPeriodEnd)}
                    </p>
                  )}

                  <PrimaryButton
                    className="mt-6 w-full justify-center"
                    onClick={() => router.push("/#pricing")}
                    type="button"
                  >
                    {planKey === "free" ? "Upgrade your plan" : "Change plan"}
                    <span aria-hidden="true">→</span>
                  </PrimaryButton>

                  <p className="mt-3 text-center text-[10px] text-[#9aa398]">
                    {planKey === "enterprise"
                      ? "You're on our highest plan."
                      : "Explore plans to unlock more capacity."}
                  </p>
                </>
              )}
            </div>
          </Panel>
          <Panel className="p-5 sm:p-6">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#f1f5ed] text-[#64804b]">
              <UserRound aria-hidden="true" className="size-4" />
            </span>

            <h2 className="mt-3 text-sm font-semibold text-[#344137]">
              Workspace owner
            </h2>

            <p className="mt-1 text-xs text-[#879087]">
              {activeOrganizationQuery.data?.name ?? "Your workspace"}
            </p>

            <div className="mt-4 border-t border-[#eff1ec] pt-4">
              {organizationOwnerQuery.isPending && organizationId ? (
                <p className="text-xs text-[#879087]">
                  Loading owner information...
                </p>
              ) : organizationOwnerQuery.isError ? (
                <p className="text-xs text-red-600">
                  Unable to load workspace owner information.
                </p>
              ) : organizationOwnerQuery.data ? (
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#dce9d0] text-xs font-semibold text-[#42613b]">
                    {organizationOwnerQuery.data.user.image ? (
                      <img
                        src={organizationOwnerQuery.data.user.image}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      organizationOwnerQuery.data.user.name
                        ?.split(" ")
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase() || "?"
                    )}
                  </span>

                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#344137]">
                      {organizationOwnerQuery.data.user.name}
                    </p>
                    <p className="truncate text-[10px] text-[#879087]">
                      {organizationOwnerQuery.data.user.email}
                    </p>
                  </div>

                  <Badge className="ml-auto shrink-0">Owner</Badge>
                </div>
              ) : (
                <p className="text-xs text-[#879087]">
                  No workspace owner information found.
                </p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
