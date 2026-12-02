import { describe, expect, it } from "vitest";
import {
  resolveStaticTemplateContent,
  stripUploadPlaceholders,
} from "./template.utils";

describe("custom template static utils", () => {
  it("returns an empty paragraph document when template content is missing", () => {
    expect(resolveStaticTemplateContent({ content: null })).toEqual({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
  });

  it("degrades legacy templateVariable nodes into plain text while preserving marks", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Owner: " },
            {
              type: "templateVariable",
              attrs: { id: "v1", name: "Assignee", fieldType: "text", options: [] },
              marks: [{ type: "bold" }],
            },
          ],
        },
      ],
    };

    expect(resolveStaticTemplateContent({ content })).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Owner: " },
            {
              type: "text",
              text: "Assignee",
              marks: [{ type: "bold" }],
            },
          ],
        },
      ],
    });
  });

  it("strips unfinished upload placeholder nodes", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "image", attrs: { placeholder: true } },
        { type: "paragraph", content: [{ type: "text", text: "Keep" }] },
      ],
    };

    expect(stripUploadPlaceholders(doc)).toEqual({
      type: "doc",
      content: [
        { type: "paragraph" },
        { type: "paragraph", content: [{ type: "text", text: "Keep" }] },
      ],
    });
  });
});
