import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api-client";
import { customTemplateApi } from "./custom-template-api";

vi.mock("@/lib/api-client", () => ({
  default: { post: vi.fn() },
}));

describe("customTemplateApi", () => {
  beforeEach(() => {
    vi.mocked(api.post).mockReset().mockResolvedValue({ data: {} });
  });

  it("posts list queries with scope, spaceId and search query", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { items: [], meta: { hasNextPage: false, nextCursor: null } },
    });

    await customTemplateApi.list({
      scope: "all",
      spaceId: "space-1",
      query: "weekly",
      cursor: "cur-1",
      limit: 30,
    });

    expect(api.post).toHaveBeenCalledWith("/extensions/templates", {
      scope: "all",
      spaceId: "space-1",
      query: "weekly",
      cursor: "cur-1",
      limit: 30,
    });
  });

  it("fetches template detail by templateId", async () => {
    await customTemplateApi.detail("tpl-1");
    expect(api.post).toHaveBeenCalledWith("/extensions/templates/info", {
      templateId: "tpl-1",
    });
  });

  it("creates a global template with spaceId set to null", async () => {
    await customTemplateApi.create({ title: "RFC", spaceId: null });
    expect(api.post).toHaveBeenCalledWith("/extensions/templates/create", {
      title: "RFC",
      spaceId: null,
    });
  });

  it("updates template fields", async () => {
    await customTemplateApi.update({
      templateId: "tpl-1",
      title: "Meeting Notes",
      spaceId: "space-2",
    });
    expect(api.post).toHaveBeenCalledWith("/extensions/templates/update", {
      templateId: "tpl-1",
      title: "Meeting Notes",
      spaceId: "space-2",
    });
  });

  it("deletes a template by templateId", async () => {
    await customTemplateApi.remove("tpl-1");
    expect(api.post).toHaveBeenCalledWith("/extensions/templates/delete", {
      templateId: "tpl-1",
    });
  });
});
