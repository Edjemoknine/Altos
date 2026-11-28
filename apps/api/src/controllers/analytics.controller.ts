import type { Context } from "hono";

import type { OrganizationEnv } from "../middlewares/organization.middleware.ts";
import { getAnalytics } from "../services/analytics/analytics.service.ts";

type AnalyticsContext = Context<OrganizationEnv>;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const OPERATIONS = ["chat", "crawl", "embedding", "transcription"] as const;

const SOURCES = ["widget", "playground", "system"] as const;

export const getAnalyticsController = async (c: AnalyticsContext) => {
  const organizationId = c.get("organizationMembership").organizationId;

  const query = c.req.query();

  const period = query.period ?? "30d";

  if (period !== "30d" && period !== "this_month") {
    return c.json(
      {
        success: false,
        message: "Period must be 30d or this_month",
      },
      400,
    );
  }

  const { agentId, operation, source, cursor } = query;

  if (agentId && !UUID_REGEX.test(agentId)) {
    return c.json(
      {
        success: false,
        message: "Invalid agent ID",
      },
      400,
    );
  }

  if (
    operation &&
    !OPERATIONS.includes(operation as (typeof OPERATIONS)[number])
  ) {
    return c.json(
      {
        success: false,
        message: "Invalid operation filter",
      },
      400,
    );
  }

  if (source && !SOURCES.includes(source as (typeof SOURCES)[number])) {
    return c.json(
      {
        success: false,
        message: "Invalid source filter",
      },
      400,
    );
  }

  const parsedLimit = query.limit ? Number(query.limit) : 20;

  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
    return c.json(
      {
        success: false,
        message: "Limit must be an integer between 1 and 100",
      },
      400,
    );
  }

  try {
    const data = await getAnalytics({
      organizationId,
      period,
      filters: {
        agentId,
        operation: operation as
          "chat" | "crawl" | "embedding" | "transcription" | undefined,
        source: source as "widget" | "playground" | "system" | undefined,
      },
      cursor,
      limit: parsedLimit,
    });

    return c.json({
      success: true,
      data,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Invalid analytics cursor"
    ) {
      return c.json(
        {
          success: false,
          message: error.message,
        },
        400,
      );
    }

    console.error("Failed to retrieve analytics:", error);

    return c.json(
      {
        success: false,
        message: "Failed to retrieve analytics",
      },
      500,
    );
  }
};
