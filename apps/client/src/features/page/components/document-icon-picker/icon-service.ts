import api from "@/lib/api-client";

export type PageIconRecord = {
  id: string;
  fileName: string;
  createdAt?: string;
  creatorId?: string;
};

export type PageIconCategory = {
  id: string;
  name: string;
};

export type PageIconMeta = {
  name?: string;
  categoryId?: string | null;
};

export type PageIconLibraryMetadata = {
  categories: PageIconCategory[];
  icons: Record<string, PageIconMeta>;
  order: string[];
};

export const EMPTY_PAGE_ICON_METADATA: PageIconLibraryMetadata = {
  categories: [],
  icons: {},
  order: [],
};

function unwrapApiData<T>(response: unknown): T {
  if (
    response &&
    typeof response === "object" &&
    !Array.isArray(response) &&
    "data" in response
  ) {
    return (response as { data: T }).data;
  }
  return response as T;
}

export async function listPageIcons(): Promise<PageIconRecord[]> {
  const response = await api.get("/attachments/page-icons");
  const data = unwrapApiData<PageIconRecord[]>(response);
  return Array.isArray(data) ? data : [];
}

export async function uploadPageIcon(png: Blob): Promise<PageIconRecord> {
  const formData = new FormData();
  formData.append(
    "file",
    new File([png], "page-icon.png", { type: "image/png" }),
  );

  const response = await api.post("/attachments/page-icon", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  const record = unwrapApiData<PageIconRecord>(response);
  if (!record || typeof record.fileName !== "string" || !record.fileName) {
    throw new Error("Invalid upload response");
  }

  return record;
}

export async function deletePageIcon(fileName: string): Promise<void> {
  await api.delete(`/attachments/page-icon/${encodeURIComponent(fileName)}`);
}

export async function getPageIconMetadata(): Promise<PageIconLibraryMetadata> {
  const response = await api.get("/attachments/page-icons/metadata");
  const data = unwrapApiData<Partial<PageIconLibraryMetadata>>(response);
  return {
    categories: Array.isArray(data?.categories) ? data.categories : [],
    icons:
      data?.icons && typeof data.icons === "object" && !Array.isArray(data.icons)
        ? data.icons
        : {},
    order: Array.isArray(data?.order) ? data.order : [],
  };
}

export async function savePageIconMetadata(
  metadata: PageIconLibraryMetadata,
): Promise<PageIconLibraryMetadata> {
  const response = await api.put("/attachments/page-icons/metadata", metadata);
  const data = unwrapApiData<Partial<PageIconLibraryMetadata>>(response);
  return {
    categories: Array.isArray(data?.categories)
      ? data.categories
      : metadata.categories,
    icons:
      data?.icons && typeof data.icons === "object" && !Array.isArray(data.icons)
        ? data.icons
        : metadata.icons,
    order: Array.isArray(data?.order) ? data.order : metadata.order,
  };
}
