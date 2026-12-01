import { and, count, desc, eq } from "drizzle-orm";
import type { Context } from "hono";

import { db } from "../db/index.ts";
import { ingestionJobs, sources } from "../db/schema.ts";
import { DuplicateDocumentError, getAgent } from "../helpers/source.service.ts";
import type { OrganizationEnv } from "../middlewares/organization.middleware.ts";
import {
  completeFileUpload,
  createFileUpload,
  createSourceUploadUrl,
  retryFailedFileUpload,
} from "../services/storage/file-upload.service.ts";
import { deleteUploadedObject } from "../services/storage/r2.service.ts";
import { createAndDispatchIngestionJob } from "../services/ingestion/ingestion-dispatch.service.ts";
import {
  parseCreateFileUploadBody,
  parseCreateSourceBody,
} from "../validators/source.validation.ts";
import {
  assertFeatureAvailable,
  assertResourceLimit,
  PlanLimitError,
} from "../services/payment/plan.service.ts";
import { createSource as createSourceService } from "../helpers/source.service.ts";
type SourceContext = Context<OrganizationEnv>;
async function checkFileSourceLimit(
  organizationId: string,
): Promise<PlanLimitError | null> {
  const [{ totalFiles }] = await db
    .select({
      totalFiles: count(),
    })
    .from(sources)
    .where(
      and(eq(sources.organizationId, organizationId), eq(sources.type, "file")),
    );

  try {
    await assertResourceLimit(organizationId, "files", totalFiles);
    return null;
  } catch (error) {
    if (error instanceof PlanLimitError) {
      return error;
    }

    throw error;
  }
}
// GET /organizations/:organizationId/agents/:agentId/sources
export const listSources = async (c: SourceContext) => {
  const { organizationId, agentId } = c.req.param();

  if (!organizationId || !agentId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  const agent = await getAgent(agentId, organizationId);

  if (!agent) {
    return c.json({ success: false, message: "Agent not found" }, 404);
  }

  const result = await db
    .select()
    .from(sources)
    .where(
      and(
        eq(sources.organizationId, organizationId),
        eq(sources.agentId, agentId),
      ),
    )
    .orderBy(desc(sources.createdAt));

  return c.json({
    success: true,
    data: result,
  });
};

// GET /organizations/:organizationId/agents/:agentId/sources/:sourceId
export const getSource = async (c: SourceContext) => {
  const { organizationId, agentId, sourceId } = c.req.param();

  if (!organizationId || !agentId || !sourceId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  const [source] = await db
    .select()
    .from(sources)
    .where(
      and(
        eq(sources.id, sourceId),
        eq(sources.organizationId, organizationId),
        eq(sources.agentId, agentId),
      ),
    )
    .limit(1);

  if (!source) {
    return c.json({ success: false, message: "Source not found" }, 404);
  }

  return c.json({
    success: true,
    data: source,
  });
};

const parseJsonBody = async (c: SourceContext): Promise<unknown | null> => {
  try {
    return await c.req.json();
  } catch {
    return null;
  }
};

// POST /organizations/:organizationId/agents/:agentId/sources
export const createSource = async (c: SourceContext) => {
  const { organizationId, agentId } = c.req.param();

  if (!organizationId || !agentId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  const agent = await getAgent(agentId, organizationId);

  if (!agent) {
    return c.json({ success: false, message: "Agent not found" }, 404);
  }

  const body = await parseJsonBody(c);

  if (body === null) {
    return c.json({ success: false, message: "Invalid JSON body" }, 400);
  }

  const validation = parseCreateSourceBody(body);

  if (!validation.success) {
    return c.json(
      { success: false, message: validation.message },
      validation.status,
    );
  }

  try {
    const feature =
      validation.data.type === "website" ? "websiteCrawling" : "textSources";

    try {
      await assertFeatureAvailable(organizationId, feature);
    } catch (error) {
      if (error instanceof PlanLimitError) {
        return c.json(
          {
            success: false,
            code: error.code,
            message: error.message,
          },
          403,
        );
      }

      throw error;
    }
    // 1. Create the source.
    const source = await createSourceService({
      organizationId,
      agentId,
      input: validation.data,
    });

    // 2. Determine the ingestion pipeline.
    const jobType =
      source.type === "website" ? "website_crawl" : "text_processing";

    // 3. Dispatch the appropriate Trigger.dev task.
    const job = await createAndDispatchIngestionJob({
      organizationId,
      agentId,
      sourceId: source.id,
      jobType,
    });

    // 4. Return immediately. Processing happens in the background.
    return c.json(
      {
        success: true,
        message: "Source created and processing queued successfully",
        data: {
          source,
          ingestionJob: {
            id: job.id,
            status: job.status,
            progress: job.progress,
          },
        },
      },
      201,
    );
  } catch (error) {
    if (error instanceof DuplicateDocumentError) {
      return c.json({ success: false, message: error.message }, 409);
    }

    console.error("Create source error:", error);

    return c.json({ success: false, message: "Failed to create source" }, 500);
  }
};

// DELETE /organizations/:organizationId/agents/:agentId/sources/:sourceId

export const deleteSource = async (c: SourceContext) => {
  const { organizationId, agentId, sourceId } = c.req.param();

  if (!organizationId || !agentId || !sourceId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  const [source] = await db
    .select()
    .from(sources)
    .where(
      and(
        eq(sources.id, sourceId),
        eq(sources.organizationId, organizationId),
        eq(sources.agentId, agentId),
      ),
    )
    .limit(1);

  if (!source) {
    return c.json({ success: false, message: "Source not found" }, 404);
  }

  try {
    if (source.storageKey) {
      await deleteUploadedObject(source.storageKey);
    }

    await db
      .delete(sources)
      .where(
        and(
          eq(sources.id, sourceId),
          eq(sources.organizationId, organizationId),
          eq(sources.agentId, agentId),
        ),
      );

    return c.json({
      success: true,
      message: "Source deleted successfully",
    });
  } catch (error) {
    console.error("Delete source error:", error);

    return c.json({ success: false, message: "Failed to delete source" }, 500);
  }
};

//**** File Upload Endpoints */

// POST /uploads/presign
export const createFileUploadUrl = async (c: SourceContext) => {
  const { organizationId, agentId } = c.req.param();

  if (!organizationId || !agentId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  const agent = await getAgent(agentId, organizationId);

  if (!agent) {
    return c.json({ success: false, message: "Agent not found" }, 404);
  }

  const body = await parseJsonBody(c);

  if (body === null) {
    return c.json({ success: false, message: "Invalid JSON body" }, 400);
  }

  const validation = parseCreateFileUploadBody(body);

  if (!validation.success) {
    return c.json(
      { success: false, message: validation.message },
      validation.status,
    );
  }

  try {
    const limitError = await checkFileSourceLimit(organizationId);

    if (limitError) {
      return c.json(
        {
          success: false,
          code: limitError.code,
          message: limitError.message,
        },
        403,
      );
    }
    const result = await createFileUpload({
      organizationId,
      agentId,
      input: validation.data,
    });

    return c.json(
      {
        success: true,
        message: "Upload URL created successfully",
        data: {
          source: result.source,
          uploadUrl: result.uploadUrl,
          expiresIn: result.expiresIn,
        },
      },
      201,
    );
  } catch (error) {
    console.error("Create file upload URL error:", error);

    return c.json(
      { success: false, message: "Failed to create upload URL" },
      500,
    );
  }
};

// POST /:sourceId/upload-url
export const refreshFileUploadUrl = async (c: SourceContext) => {
  const { organizationId, agentId, sourceId } = c.req.param();

  if (!organizationId || !agentId || !sourceId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  try {
    const result = await createSourceUploadUrl({
      organizationId,
      agentId,
      sourceId,
    });

    if (!result) {
      return c.json(
        { success: false, message: "Pending file source not found" },
        404,
      );
    }

    return c.json({
      success: true,
      data: {
        source: result.source,
        uploadUrl: result.uploadUrl,
        expiresIn: result.expiresIn,
      },
    });
  } catch (error) {
    console.error("Refresh upload URL error:", error);

    return c.json(
      { success: false, message: "Failed to refresh upload URL" },
      500,
    );
  }
};

// POST /:sourceId/complete
export const confirmFileUpload = async (c: SourceContext) => {
  const { organizationId, agentId, sourceId } = c.req.param();

  if (!organizationId || !agentId || !sourceId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  try {
    const result = await completeFileUpload({
      organizationId,
      agentId,
      sourceId,
    });

    if (!result.success) {
      if (result.reason === "not_found") {
        return c.json(
          { success: false, message: "File source not found" },
          404,
        );
      }

      if (result.reason === "not_uploaded") {
        return c.json(
          { success: false, message: "File has not been uploaded yet" },
          409,
        );
      }

      if (result.reason === "invalid_status") {
        return c.json(
          {
            success: false,
            message: "File source cannot be completed in its current state",
          },
          409,
        );
      }

      if (result.reason === "extraction_failed") {
        return c.json({ success: false, message: result.message }, 422);
      }

      if (result.reason === "duplicate") {
        return c.json({ success: false, message: result.message }, 409);
      }

      return c.json(
        {
          success: false,
          message: "Uploaded file does not match the expected file details",
        },
        400,
      );
    }

    // Extraction succeeded. Now enqueue background ingestion.
    const job = await createAndDispatchIngestionJob({
      organizationId,
      agentId,
      sourceId,
      jobType: "file_processing",
    });

    return c.json({
      success: true,
      message: "File uploaded successfully. Processing has started.",
      data: {
        source: result.source,
        ingestionJob: {
          id: job.id,
          status: job.status,
          progress: job.progress,
        },
      },
    });
  } catch (error) {
    console.error("Confirm file upload error:", error);

    return c.json(
      { success: false, message: "Failed to confirm file upload" },
      500,
    );
  }
};

// POST /:sourceId/retry
export const retrySourceProcessing = async (c: SourceContext) => {
  const { organizationId, agentId, sourceId } = c.req.param();

  if (!organizationId || !agentId || !sourceId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  try {
    const result = await retryFailedFileUpload({
      organizationId,
      agentId,
      sourceId,
    });

    if (!result.success) {
      if (result.reason === "not_found") {
        return c.json({ success: false, message: "Source not found" }, 404);
      }

      if (result.reason === "not_file") {
        return c.json(
          {
            success: false,
            message: "Retry is currently supported only for file sources",
          },
          409,
        );
      }

      if (result.reason === "not_failed") {
        return c.json(
          { success: false, message: "Only failed sources can be retried" },
          409,
        );
      }

      if (result.reason === "not_uploaded") {
        return c.json(
          {
            success: false,
            message: "The original file is no longer available",
          },
          409,
        );
      }

      if (result.reason === "extraction_failed") {
        return c.json({ success: false, message: result.message }, 422);
      }

      if (result.reason === "duplicate") {
        return c.json({ success: false, message: result.message }, 409);
      }

      if (result.reason === "invalid_file") {
        return c.json(
          { success: false, message: "The stored file is invalid" },
          422,
        );
      }

      return c.json(
        {
          success: false,
          message: "File source cannot be retried in its current state",
        },
        409,
      );
    }

    const job = await createAndDispatchIngestionJob({
      organizationId,
      agentId,
      sourceId,
      jobType: "file_processing",
    });

    return c.json({
      success: true,
      message: "Source processing has been restarted.",
      data: {
        source: result.source,
        ingestionJob: {
          id: job.id,
          status: job.status,
          progress: job.progress,
        },
      },
    });
  } catch (error) {
    console.error("Retry source processing error:", error);

    return c.json(
      { success: false, message: "Failed to retry source processing" },
      500,
    );
  }
};

// GET /organizations/:organizationId/agents/:agentId/sources/:sourceId/ingestion
export const getSourceIngestionStatus = async (c: SourceContext) => {
  const { organizationId, agentId, sourceId } = c.req.param();

  if (!organizationId || !agentId || !sourceId) {
    return c.json({ success: false, message: "Missing route parameters" }, 400);
  }

  // Verify that the source belongs to this organization and agent.
  const [source] = await db
    .select({
      id: sources.id,
      status: sources.status,
    })
    .from(sources)
    .where(
      and(
        eq(sources.id, sourceId),
        eq(sources.organizationId, organizationId),
        eq(sources.agentId, agentId),
      ),
    )
    .limit(1);

  if (!source) {
    return c.json({ success: false, message: "Source not found" }, 404);
  }

  // Retrieve the latest ingestion job for this source.
  const [job] = await db
    .select({
      id: ingestionJobs.id,
      jobType: ingestionJobs.jobType,
      status: ingestionJobs.status,
      progress: ingestionJobs.progress,
      errorMessage: ingestionJobs.errorMessage,
      startedAt: ingestionJobs.startedAt,
      completedAt: ingestionJobs.completedAt,
      createdAt: ingestionJobs.createdAt,
    })
    .from(ingestionJobs)
    .where(
      and(
        eq(ingestionJobs.sourceId, sourceId),
        eq(ingestionJobs.organizationId, organizationId),
        eq(ingestionJobs.agentId, agentId),
      ),
    )
    .orderBy(desc(ingestionJobs.createdAt))
    .limit(1);

  return c.json({
    success: true,
    data: {
      source: {
        id: source.id,
        status: source.status,
      },
      ingestionJob: job ?? null,
    },
  });
};
