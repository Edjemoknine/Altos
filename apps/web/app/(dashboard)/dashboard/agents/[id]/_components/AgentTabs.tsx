"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@repo/ui/components/button";
import type { Agent } from "@/types/agents";
import { AgentApiKeyProvider } from "./AgentApiKeyContext";
import { AgentTabPanelSkeleton } from "../../../../_components/dashboard-ui";

const AgentConfigurationTab = dynamic(
  () =>
    import("./AgentConfigurationTab").then(
      (module) => module.AgentConfigurationTab,
    ),
  { loading: () => <AgentTabPanelSkeleton /> },
);
const KnowledgeBaseTab = dynamic(
  () =>
    import("./dataTab/KnowledgeBaseTab").then(
      (module) => module.KnowledgeBaseTab,
    ),
  { loading: () => <AgentTabPanelSkeleton /> },
);
const ApiKeyTab = dynamic(
  () => import("./ApiKeyTab").then((module) => module.ApiKeyTab),
  { loading: () => <AgentTabPanelSkeleton /> },
);
const EmbedWidgetTab = dynamic(
  () => import("./EmbedWidgetTab").then((module) => module.EmbedWidgetTab),
  { loading: () => <AgentTabPanelSkeleton /> },
);
const TestAgentTab = dynamic(
  () => import("./chatTab/TestAgentTab").then((module) => module.TestAgentTab),
  { loading: () => <AgentTabPanelSkeleton /> },
);

type AgentTab = "configuration" | "knowledge" | "api-key" | "embed" | "test";

const tabs: { id: AgentTab; label: string }[] = [
  { id: "configuration", label: "Configuration" },
  { id: "knowledge", label: "Knowledge base" },
  { id: "api-key", label: "API key" },
  { id: "embed", label: "Embed widget" },
  { id: "test", label: "Test agent" },
];

export function AgentTabs({
  agent,
  organizationId,
}: {
  agent: Agent;
  organizationId: string;
}) {
  const [activeTab, setActiveTab] = useState<AgentTab>("configuration");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("test")) {
      setActiveTab("test");
    }
  }, []);

  return (
    <>
      <div className="mb-5 overflow-x-auto border-b border-[#e3e8df]">
        <div
          aria-label="Agent settings"
          className="flex min-w-max gap-6"
          role="tablist"
        >
          {tabs.map((tab) => (
            <Button
              aria-selected={activeTab === tab.id}
              className={`h-auto rounded-none border-b-2 bg-transparent px-0.5 pb-3 pt-1 text-xs font-semibold transition hover:bg-transparent ${
                activeTab === tab.id
                  ? "border-b-[#6e914c] text-[#456337]"
                  : "border-transparent text-[#849084] hover:text-[#4f5e51]"
              }`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
              variant="ghost"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>
      <AgentApiKeyProvider key={agent.id}>
        {activeTab === "configuration" && (
          <AgentConfigurationTab agent={agent} />
        )}

        {activeTab === "knowledge" && <KnowledgeBaseTab />}

        {activeTab === "api-key" && <ApiKeyTab agentId={agent.id} />}

        {activeTab === "embed" && <EmbedWidgetTab publicId={agent.publicId} />}
        {activeTab === "test" && (
          <TestAgentTab
            agentName={agent.name}
            agentId={agent.id}
            organizationId={organizationId}
          />
        )}
      </AgentApiKeyProvider>
    </>
  );
}
