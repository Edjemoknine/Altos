import axios from "axios";
import { api, API_URL } from "../api";

type AvatarUploadResponse = {
  success: boolean;
  message?: string;
  data?: {
    image: string;
  };
};

export async function uploadUserAvatar(file: File): Promise<string> {
  if (!API_URL) {
    throw new Error("API URL is not configured.");
  }

  const formData = new FormData();
  formData.append("avatar", file);

  try {
    const response = await api.post<AvatarUploadResponse>(
      "/api/users/avatar",
      formData,
    );

    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message ?? "Unable to upload avatar.");
    }

    return response.data.data.image;
  } catch (error) {
    if (axios.isAxiosError<AvatarUploadResponse>(error)) {
      throw new Error(
        error.response?.data.message ??
          "Unable to upload avatar. Please try again.",
      );
    }

    throw error instanceof Error
      ? error
      : new Error("Unable to upload avatar.");
  }
}
