"use client";

import { Bot } from "lucide-react";

import { TestAgentComposer } from "./TestAgentComposer";
import { TestAgentMessages } from "./TestAgentMessages";
import { useTestAgentConversation } from "./useTestAgentConversation";
import { Panel } from "@/app/(dashboard)/_components/dashboard-ui";
import { useRouter } from "next/navigation";

type TestAgentTabProps = {
  agentName: string;
  agentId: string;
  organizationId: string;
};

export function TestAgentTab({
  agentName,
  agentId,
  organizationId,
}: TestAgentTabProps) {
  const {
    addVoicePreview,
    canSendMessage,
    isRestoring,
    isSending,
    messages,
    sendMessage,
  } = useTestAgentConversation({ agentName, agentId });
  const router = useRouter();
  function handleUpgrade(plan: "starter" | "pro") {
    const params = new URLSearchParams({
      organizationId,
      plan,
      interval: "monthly",
    });

    router.push(`/billing/checkout?${params.toString()}`);
  }
  return (
    <Panel className="max-w-3xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#eff1ec] px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#f1f5ed] text-[#64804b]">
            <Bot className="size-4" />
          </span>

          <div>
            <h2 className="text-sm font-semibold text-[#27342b]">
              Test {agentName}
            </h2>

            <p className="mt-1 text-xs text-[#879087]">
              Preview text and voice interactions.
            </p>
          </div>
        </div>

        <span className="flex items-center gap-1.5 text-[10px] font-medium text-[#6f8958]">
          <span className="size-1.5 rounded-full bg-[#8ab45e]" />
          Preview
        </span>
      </div>

      <TestAgentMessages
        isRestoring={isRestoring}
        messages={messages}
        onUpgrade={handleUpgrade}
      />
      <TestAgentComposer
        key={agentId}
        canSendMessage={canSendMessage}
        isRestoring={isRestoring}
        isSending={isSending}
        onSendMessage={sendMessage}
        onVoicePreview={addVoicePreview}
      />
    </Panel>
  );
}
