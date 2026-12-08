import { randomUUID } from "node:crypto";

import { auth } from "../auth/auth.ts";
import {
  deleteUploadedObject,
  getPublicObjectUrl,
  uploadObject,
} from "../services/storage/r2.service.ts";
import { LOGO_TYPES, MAX_LOGO_SIZE } from "../config/upload.ts";
// Reuse these from your existing agent logo upload implementation.

function getR2StorageKeyFromPublicUrl(url: string | null): string | null {
  const publicBaseUrl = process.env.R2_PUBLIC_URL?.replace(/\/+$/, "");

  if (!publicBaseUrl || !url?.startsWith(`${publicBaseUrl}/`)) {
    return null;
  }

  try {
    return decodeURIComponent(url.slice(publicBaseUrl.length + 1));
  } catch {
    return null;
  }
}

export const uploadUserAvatar = async (c: any) => {
  const user = c.get("user");

  if (!user) {
    return c.json({ success: false, message: "Unauthorized" }, 401);
  }

  let formData: FormData;

  try {
    formData = await c.req.formData();
  } catch {
    return c.json(
      { success: false, message: "Invalid multipart form data" },
      400,
    );
  }

  const file = formData.get("avatar");

  if (!(file instanceof File)) {
    return c.json(
      { success: false, message: "An avatar image is required" },
      400,
    );
  }

  if (file.size === 0 || file.size > MAX_LOGO_SIZE) {
    return c.json(
      { success: false, message: "Avatar must be between 1 byte and 2 MB" },
      400,
    );
  }

  const imageType = LOGO_TYPES[file.type as keyof typeof LOGO_TYPES];

  if (!imageType) {
    return c.json(
      {
        success: false,
        message: "Only PNG, JPEG, and WebP images are allowed",
      },
      400,
    );
  }

  const body = Buffer.from(await file.arrayBuffer());

  if (!imageType.matches(body)) {
    return c.json(
      { success: false, message: "The uploaded file is not a valid image" },
      400,
    );
  }

  const storageKey = `users/${user.id}/avatar/${randomUUID()}.${imageType.extension}`;

  let uploaded = false;

  try {
    await uploadObject({
      storageKey,
      contentType: file.type,
      body,
    });

    uploaded = true;

    const avatarUrl = getPublicObjectUrl(storageKey);

    // Update the Better Auth user's image through its server API.
    const updatedUser = await auth.api.updateUser({
      body: {
        image: avatarUrl,
      },
      headers: c.req.raw.headers,
    });

    // Delete the new object if Better Auth did not save the update.
    if (!updatedUser) {
      await deleteUploadedObject(storageKey);

      return c.json(
        { success: false, message: "Unable to update your avatar" },
        500,
      );
    }

    // Delete the previous avatar only after the new URL is saved.
    const previousStorageKey = getR2StorageKeyFromPublicUrl(user.image ?? null);

    if (previousStorageKey) {
      try {
        await deleteUploadedObject(previousStorageKey);
      } catch (error) {
        console.error("Failed to delete previous user avatar:", error);
      }
    }

    return c.json({
      success: true,
      message: "Avatar uploaded successfully",
      data: {
        image: avatarUrl,
      },
    });
  } catch (error) {
    if (uploaded) {
      try {
        await deleteUploadedObject(storageKey);
      } catch (cleanupError) {
        console.error("Failed to clean up uploaded avatar:", cleanupError);
      }
    }

    console.error("Failed to upload user avatar:", error);

    return c.json({ success: false, message: "Failed to upload avatar" }, 500);
  }
};
