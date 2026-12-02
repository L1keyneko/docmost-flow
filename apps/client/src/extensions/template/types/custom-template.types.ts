export type CustomTemplateScope = "all" | "workspace" | "space" | "mine";

export interface CustomTemplateAuthor {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface CustomTemplate {
  id: string;
  title: string;
  description?: string;
  content?: unknown;
  icon?: string | null;
  spaceId?: string | null;
  workspaceId: string;
  creatorId: string;
  lastUpdatedById?: string;
  creator?: CustomTemplateAuthor;
  lastUpdatedBy?: CustomTemplateAuthor;
  createdAt: string;
  updatedAt: string;
}

export interface CustomTemplateListQuery {
  scope?: CustomTemplateScope;
  spaceId?: string;
  cursor?: string;
  limit?: number;
  query?: string;
}

export interface CreateCustomTemplatePayload {
  title?: string;
  icon?: string | null;
  description?: string;
  spaceId?: string | null;
  content?: unknown;
}

export interface UpdateCustomTemplatePayload {
  templateId: string;
  title?: string;
  icon?: string | null;
  description?: string;
  spaceId?: string | null;
  content?: unknown;
}
