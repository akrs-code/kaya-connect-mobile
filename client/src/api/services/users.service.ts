/**
 * @file users.service.ts
 * @description API service methods for managing current user data, public profiles, and onboarding profile attributes.
 */

import { client, uploadNativeFile } from "../core/client";
import {
  PublicProfile,
  PortfolioItem,
  UpdateProfileDto,
  User,
  UserProfile,
  UserWithProfile,
  Review,
  Opportunity,
} from "../types";

export const usersService = {
  async submitAccountAppeal(reason: string) {
    return client.post<{ status: string }>("/users/me/account-appeal", {
      reason,
    });
  },
  async registerPushToken(token: string, platform: "ios" | "android" | "web") {
    return client.post("/users/me/push-tokens", { token, platform });
  },
  /**
   * Retrieves the authenticated user's account details and associated profile record.
   */
  async getMe(): Promise<UserWithProfile> {
    return client.get<UserWithProfile>("/users/me");
  },

  /**
   * Updates basic account information such as official full name.
   * @param data Payload containing new full name
   */
  async updateMe(data: { fullName: string }): Promise<User> {
    return client.patch<User>("/users/me", data);
  },

  /**
   * Upserts the user's profile with skills, service areas, bio, and availability slots.
   * Invoked upon completion of the Onboarding Wizard.
   * @param data Partial profile payload matching profileSchema
   */
  async upsertProfile(data: UpdateProfileDto): Promise<UserProfile> {
    return client.put<UserProfile>("/users/me/profile", data);
  },

  async uploadAvatar(file: {
    uri: string;
    mimeType: string;
    fileName?: string;
    file?: Blob;
  }): Promise<{ avatarUrl: string }> {
    return uploadNativeFile<{ avatarUrl: string }>("/users/me/avatar", {
      uri: file.uri,
      mimeType: file.mimeType,
      fieldName: "image",
      ...(file.fileName ? { fileName: file.fileName } : {}),
      ...(file.file ? { file: file.file } : {}),
    });
  },

  async saveCloudinaryAvatar(data: {
    url: string;
    publicId: string;
    size: number;
  }): Promise<{ avatarUrl: string }> {
    return client.patch<{ avatarUrl: string }>(
      "/users/me/avatar/cloudinary",
      data,
    );
  },

  /**
   * Uploads a sample portfolio item with an attached photo through the backend multipart endpoint.
   */
  async addPortfolio(
    file: { uri: string; mimeType: string; fileName?: string; file?: Blob },
    title: string,
    description?: string,
  ): Promise<PortfolioItem> {
    return uploadNativeFile<PortfolioItem>("/users/me/portfolio", {
      uri: file.uri,
      mimeType: file.mimeType,
      fieldName: "image",
      ...(file.fileName ? { fileName: file.fileName } : {}),
      ...(file.file ? { file: file.file } : {}),
      parameters: {
        title: title.trim(),
        ...(description?.trim() ? { description: description.trim() } : {}),
      },
    });
  },

  async saveCloudinaryPortfolio(data: {
    url: string;
    publicId: string;
    size: number;
    title: string;
    description?: string;
  }): Promise<PortfolioItem> {
    return client.post<PortfolioItem>("/users/me/portfolio/cloudinary", data);
  },

  async addPortfolioLink(data: {
    title: string;
    description?: string;
    linkUrl: string;
  }): Promise<PortfolioItem> {
    return client.post<PortfolioItem>("/users/me/portfolio/link", data);
  },

  /**
   * Removes a specific portfolio item by ID.
   * @param id Portfolio subdocument ID
   */
  async removePortfolio(id: string): Promise<void> {
    return client.delete(`/users/me/portfolio/${id}`);
  },

  /**
   * Fetches public profile details, skills, and ratings of any campus community member.
   * @param id Target user ID
   */
  async getPublicProfile(id: string): Promise<PublicProfile> {
    return client.get<PublicProfile>(`/users/${id}/profile`);
  },

  /**
   * Fetches the completed gig and task history for a user.
   * @param id Target user ID
   */
  async getHistory(id: string): Promise<any> {
    return client.get(`/users/${id}/history`);
  },

  async getCompletedWorkCount(id: string): Promise<{ count: number }> {
    return client.get<{ count: number }>(`/users/${id}/completed-count`);
  },

  /**
   * Retrieves paginated community reviews for a user.
   * @param id Target user ID
   */
  async getReviews(id: string): Promise<{
    items: Review[];
    total: number;
    page: number;
    limit: number;
  }> {
    return client.get(`/users/${id}/reviews`);
  },

  async listSavedOpportunities(): Promise<Opportunity[]> {
    return client.get("/users/me/saved-opportunities");
  },

  async saveOpportunity(id: string): Promise<{ saved: true }> {
    return client.post(`/users/me/saved-opportunities/${id}`);
  },

  async removeSavedOpportunity(id: string): Promise<void> {
    return client.delete(`/users/me/saved-opportunities/${id}`);
  },
};
