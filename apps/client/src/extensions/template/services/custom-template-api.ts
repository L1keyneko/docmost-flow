import api from "@/lib/api-client";
import type { IPagination } from "@/lib/types.ts";
import type {
  CreateCustomTemplatePayload,
  CustomTemplate,
  CustomTemplateListQuery,
  UpdateCustomTemplatePayload,
} from "../types/custom-template.types";

const BASE_ENDPOINT = "/extensions/templates";

export async function fetchCustomTemplates(
  params: CustomTemplateListQuery = {},
): Promise<IPagination<CustomTemplate>> {
  const response = await api.post<IPagination<CustomTemplate>>(
    BASE_ENDPOINT,
    params,
  );
  return response.data;
}

export async function fetchCustomTemplateDetail(
  templateId: string,
): Promise<CustomTemplate> {
  const response = await api.post<CustomTemplate>(`${BASE_ENDPOINT}/info`, {
    templateId,
  });
  return response.data;
}

export async function createCustomTemplate(
  payload: CreateCustomTemplatePayload,
): Promise<{ id: string }> {
  const response = await api.post<{ id: string }>(
    `${BASE_ENDPOINT}/create`,
    payload,
  );
  return response.data;
}

export async function updateCustomTemplate(
  payload: UpdateCustomTemplatePayload,
): Promise<CustomTemplate> {
  const response = await api.post<CustomTemplate>(
    `${BASE_ENDPOINT}/update`,
    payload,
  );
  return response.data;
}

export async function deleteCustomTemplate(templateId: string): Promise<void> {
  await api.post<void>(`${BASE_ENDPOINT}/delete`, { templateId });
}

export const customTemplateApi = {
  list: fetchCustomTemplates,
  detail: fetchCustomTemplateDetail,
  create: createCustomTemplate,
  update: updateCustomTemplate,
  remove: deleteCustomTemplate,
};
