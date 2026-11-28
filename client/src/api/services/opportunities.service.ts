/**
 * @file opportunities.service.ts
 * @description API service for creating, browsing, filtering, and managing gigs and volunteer opportunities.
 */

import { client, uploadNativeFile } from "../core/client";
import {
  isCloudinaryPublicUploadConfigured,
  uploadImageToCloudinary,
} from "./cloudinary.service";
import { Opportunity, OpportunityAttachment, OpportunityType } from "../types";
import { OpportunityAttachmentDraft } from "@/utils/opportunity-attachment";

export interface OpportunityQuery {
  page?: number;
  limit?: number;
  type?: OpportunityType;
  category?: string;
  q?: string;
  search?: string;
  area?: string;
  location?: string;
  compensationType?: "paid" | "unpaid";
}

export const opportunitiesService = {
  /**
   * Retrieves a paginated list of published gigs and volunteer opportunities.
   * @param query Optional filtering criteria (type, category, search query, location area)
   */
  async list(
    query?: OpportunityQuery,
  ): Promise<{ items: Opportunity[]; total: number }> {
    const params = new URLSearchParams();
    if (query?.page) params.append("page", String(query.page));
    if (query?.limit) params.append("limit", String(query.limit));
    if (query?.type) params.append("type", query.type);
    if (query?.category) params.append("category", query.category);
    if (query?.q || query?.search) params.append("q", query.q || query.search!);
    if (query?.area || query?.location)
      params.append("area", query.area || query.location!);
    if (query?.compensationType)
      params.append("compensationType", query.compensationType);

    const queryString = params.toString() ? `?${params.toString()}` : "";
    return client.get(`/opportunities${queryString}`);
  },

  /**
   * Fetches the listings created by the authenticated requester.
   */
  async mine(): Promise<Opportunity[]> {
    return client.get<Opportunity[]>("/opportunities/mine");
  },

  /**
   * Fetches full details for a single opportunity.
   * @param id Opportunity ID
   */
  async getOne(id: string): Promise<Opportunity> {
    return client.get<Opportunity>(`/opportunities/${id}`);
  },

  /**
   * Creates a new draft opportunity.
   * @param data Creation payload
   */
  async create(data: Partial<Opportunity>): Promise<Opportunity> {
    return client.post<Opportunity>("/opportunities", data);
  },

  /**
   * Updates an existing opportunity listing.
   * @param id Opportunity ID
   * @param data Update payload
   */
  async update(id: string, data: Partial<Opportunity>): Promise<Opportunity> {
    return client.patch<Opportunity>(`/opportunities/${id}`, data);
  },

  async uploadAttachment(
    id: string,
    file: OpportunityAttachmentDraft,
  ): Promise<OpportunityAttachment> {
    if (isCloudinaryPublicUploadConfigured()) {
      const uploaded = await uploadImageToCloudinary(
        {
          uri: file.uri,
          mimeType: file.mimeType,
          fileName: file.name,
          size: file.size,
          ...(file.file ? { file: file.file } : {}),
        },
        "opportunities",
      );
      return client.post<OpportunityAttachment>(
        `/opportunities/${id}/attachments/cloudinary`,
        {
          url: uploaded.secure_url,
          publicId: uploaded.public_id,
          fileName: file.name,
          mimeType: file.mimeType,
          size: uploaded.bytes || file.size || 0,
        },
      );
    }

    return uploadNativeFile<OpportunityAttachment>(
      `/opportunities/${id}/attachments`,
      {
        uri: file.uri,
        mimeType: file.mimeType,
        fieldName: "file",
        fileName: file.name,
        ...(file.file ? { file: file.file } : {}),
      },
    );
  },
  async removeAttachment(
    id: string,
    attachmentId: string,
  ): Promise<Opportunity> {
    return client.delete<Opportunity>(
      `/opportunities/${id}/attachments/${attachmentId}`,
    );
  },

  /**
   * Publishes an existing opportunity to make it visible across the community.
   * @param id Opportunity ID
   */
  async publish(id: string): Promise<Opportunity> {
    return client.post<Opportunity>(`/opportunities/${id}/publish`);
  },

  /**
   * Closes an opportunity to cease receiving applications.
   * @param id Opportunity ID
   */
  async close(id: string): Promise<Opportunity> {
    return client.post<Opportunity>(`/opportunities/${id}/close`);
  },
};
