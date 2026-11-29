"use client";

import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSignInMutation, useSignUpMutation } from "@/auth/auth-mutations";

type AuthFormProps = {
  mode: "sign-in" | "sign-up";
  callbackURL?: string;
};

export function AuthForm({ mode, callbackURL }: AuthFormProps) {
  const router = useRouter();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const signInMutation = useSignInMutation();
  const signUpMutation = useSignUpMutation();
  const isSignUp = mode === "sign-up";
  const activeMutation = isSignUp ? signUpMutation : signInMutation;
  const redirectTo =
    callbackURL?.startsWith("/") && !callbackURL.startsWith("//")
      ? callbackURL
      : "/dashboard";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const onSuccess = () => {
      router.replace(redirectTo);
      router.refresh();
    };

    if (isSignUp) {
      signUpMutation.mutate(
        {
          name: String(formData.get("name") ?? ""),
          email,
          password,
          callbackURL: redirectTo,
        },
        { onSuccess },
      );
      return;
    }

    signInMutation.mutate(
      { email, password, callbackURL: redirectTo },
      { onSuccess },
    );
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      {isSignUp && (
        <div>
          <label
            htmlFor="name"
            className="mb-2 block text-sm font-medium text-[#303a32]"
          >
            Full name
          </label>
          <input
            autoComplete="name"
            className="h-12 w-full rounded-xl border border-[#dfe5d9] bg-white px-4 text-sm outline-none transition placeholder:text-[#a0a89f] focus:border-[#7c9d50] focus:ring-4 focus:ring-[#c5ef70]/20"
            id="name"
            name="name"
            placeholder="Your name"
            required
          />
        </div>
      )}

      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-sm font-medium text-[#303a32]"
        >
          Work email
        </label>
        <input
          autoComplete="email"
          className="h-12 w-full rounded-xl border border-[#dfe5d9] bg-white px-4 text-sm outline-none transition placeholder:text-[#a0a89f] focus:border-[#7c9d50] focus:ring-4 focus:ring-[#c5ef70]/20"
          id="email"
          name="email"
          placeholder="you@company.com"
          required
          type="email"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-medium text-[#303a32]"
        >
          Password
        </label>
        <div className="relative">
          <input
            autoComplete={isSignUp ? "new-password" : "current-password"}
            className="h-12 w-full rounded-xl border border-[#dfe5d9] bg-white px-4 pr-12 text-sm outline-none transition placeholder:text-[#a0a89f] focus:border-[#7c9d50] focus:ring-4 focus:ring-[#c5ef70]/20"
            id="password"
            minLength={8}
            name="password"
            placeholder="At least 8 characters"
            required
            type={isPasswordVisible ? "text" : "password"}
          />
          <button
            aria-label={isPasswordVisible ? "Hide password" : "Show password"}
            aria-pressed={isPasswordVisible}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-[#7b867b] transition hover:text-[#344137] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#547833]"
            onClick={() => setIsPasswordVisible((visible) => !visible)}
            type="button"
          >
            {isPasswordVisible ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>
        {isSignUp && (
          <p className="mt-2 text-xs text-[#879087]">
            Use at least 8 characters.
          </p>
        )}
      </div>

      <button
        className="flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#17221b] px-5 text-sm font-semibold text-white transition hover:bg-[#304536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#547833] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={activeMutation.isPending}
        type="submit"
      >
        {activeMutation.isPending
          ? isSignUp
            ? "Creating account..."
            : "Signing in..."
          : isSignUp
            ? "Create account"
            : "Sign in"}
        <span aria-hidden="true" className="ml-2 text-[#c5ef70]">
          →
        </span>
      </button>

      <p
        aria-live="assertive"
        className="min-h-5 text-center text-sm text-red-700"
        role="alert"
      >
        {activeMutation.error?.message ?? ""}
      </p>
    </form>
  );
}
