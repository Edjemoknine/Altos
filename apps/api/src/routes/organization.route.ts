import { Hono } from "hono";

import { requireAuth } from "../middlewares/auth.middleware.ts";
import agentRoutes from "./agent.routes.ts";
import sourceRoutes from "./source.route.ts";
import { getAnalyticsController } from "../controllers/analytics.controller.ts";
import { requireOrganizationRole } from "../middlewares/organization.middleware.ts";
const organizationRoutes = new Hono();

organizationRoutes.use("*", requireAuth);

organizationRoutes.route("/:organizationId/agents", agentRoutes);
organizationRoutes.route(
  "/:organizationId/agents/:agentId/sources",
  sourceRoutes,
);
organizationRoutes.get(
  "/:organizationId/analytics",
  requireOrganizationRole(["owner", "member"]),
  getAnalyticsController,
);
export default organizationRoutes;
