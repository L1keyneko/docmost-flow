import {
  infiniteQueryOptions,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { queryClient as rootQueryClient } from "@/main.tsx";
import { customTemplateApi } from "../services/custom-template-api";
import type {
  CreateCustomTemplatePayload,
  CustomTemplate,
  CustomTemplateScope,
  UpdateCustomTemplatePayload,
} from "../types/custom-template.types";

const PAGE_SIZE = 30;

export interface CustomTemplateListFilter {
  scope?: CustomTemplateScope;
  spaceId?: string;
  query?: string;
}

export const customTemplateKeys = {
  root: ["custom-templates"] as const,
  lists: () => [...customTemplateKeys.root, "list"] as const,
  list: (filter: CustomTemplateListFilter) =>
    [...customTemplateKeys.lists(), filter] as const,
  details: () => [...customTemplateKeys.root, "detail"] as const,
  detail: (templateId: string) =>
    [...customTemplateKeys.details(), templateId] as const,
};

function extractApiErrorMessage(error: unknown): string | undefined {
  return (error as { response?: { data?: { message?: string } } })?.response
    ?.data?.message;
}

function buildListQueryOptions(filter: CustomTemplateListFilter = {}) {
  const normalized: CustomTemplateListFilter = {
    scope: filter.scope ?? "all",
    spaceId: filter.spaceId,
    query: filter.query,
  };

  return infiniteQueryOptions({
    queryKey: customTemplateKeys.list(normalized),
    queryFn: ({ pageParam }) =>
      customTemplateApi.list({
        ...normalized,
        cursor: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) =>
      page.meta.hasNextPage ? page.meta.nextCursor : undefined,
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  });
}

export function useCustomTemplateListQuery(
  filter?: CustomTemplateListFilter,
  options?: { enabled?: boolean },
) {
  return useInfiniteQuery({
    ...buildListQueryOptions(filter),
    enabled: options?.enabled ?? true,
  });
}

export function prefetchCustomTemplateList(filter?: CustomTemplateListFilter) {
  void rootQueryClient.prefetchInfiniteQuery(buildListQueryOptions(filter));
}

export function useCustomTemplateDetailQuery(
  templateId: string | null | undefined,
): UseQueryResult<CustomTemplate, Error> {
  return useQuery({
    queryKey: customTemplateKeys.detail(templateId ?? ""),
    queryFn: () => customTemplateApi.detail(templateId!),
    enabled: Boolean(templateId),
  });
}

export function useCreateCustomTemplateMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation<{ id: string }, Error, CreateCustomTemplatePayload>({
    mutationFn: (payload) => customTemplateApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: customTemplateKeys.lists(),
      });
      notifications.show({ message: t("Template created successfully") });
    },
    onError: (error) => {
      const apiMsg = extractApiErrorMessage(error);
      notifications.show({
        message: apiMsg ? t(apiMsg) : t("Failed to create template"),
        color: "red",
      });
    },
  });
}

export function useUpdateCustomTemplateMutation() {
  const queryClient = useQueryClient();

  return useMutation<CustomTemplate, Error, UpdateCustomTemplatePayload>({
    mutationFn: (payload) => customTemplateApi.update(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(customTemplateKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({
        queryKey: customTemplateKeys.lists(),
      });
    },
  });
}

export function useDeleteCustomTemplateMutation() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation<void, Error, string>({
    mutationFn: (templateId) => customTemplateApi.remove(templateId),
    onSuccess: (_data, templateId) => {
      queryClient.removeQueries({
        queryKey: customTemplateKeys.detail(templateId),
      });
      void queryClient.invalidateQueries({
        queryKey: customTemplateKeys.lists(),
      });
      notifications.show({ message: t("Template deleted") });
    },
    onError: (error) => {
      const apiMsg = extractApiErrorMessage(error);
      notifications.show({
        message: apiMsg ? t(apiMsg) : t("Failed to delete template"),
        color: "red",
      });
    },
  });
}
