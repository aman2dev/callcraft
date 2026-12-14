import { z } from "zod";

export const pageSpecSchema = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
  description: z.string(),
  sections: z.array(z.string()),
});

export const websiteSpecSchema = z.object({
  projectName: z.string().min(1),
  summary: z.string(),
  goals: z.array(z.string()),
  pages: z.array(pageSpecSchema),
  features: z.array(z.string()),
  design: z.object({
    style: z.string(),
    primaryColor: z.string(),
    typography: z.string(),
    notes: z.string(),
  }),
  techStack: z.array(z.string()),
  openQuestions: z.array(z.string()),
});

export type PageSpec = z.infer<typeof pageSpecSchema>;
export type WebsiteSpec = z.infer<typeof websiteSpecSchema>;

export interface SpecUpdatePayload {
  roomId: string;
  markdown: string;
  jsonSpec: WebsiteSpec;
  updatedAt: string;
}

export interface SpecDocumentPayload {
  roomId: string;
  markdownContent: string;
  jsonSpec: WebsiteSpec | null;
  designHtml: string;
  updatedAt: string;
}

export function createEmptyWebsiteSpec(projectName: string): WebsiteSpec {
  return {
    projectName,
    summary: "",
    goals: [],
    pages: [],
    features: [],
    design: {
      style: "",
      primaryColor: "",
      typography: "",
      notes: "",
    },
    techStack: [],
    openQuestions: [],
  };
}

function bulletList(items: string[], fallback = "_Not captured yet._"): string {
  return items.length > 0 ? items.map((item) => `- ${item}`).join("\n") : fallback;
}

/**
 * Renders the structured spec into the Markdown document shown in the live
 * spec drawer. Keeping the renderer here means the server and web app always
 * agree on the document format.
 */
export function renderSpecMarkdown(
  spec: WebsiteSpec,
  updatedAt: Date = new Date(),
): string {
  const pages =
    spec.pages.length > 0
      ? spec.pages
          .map((page) => {
            const sections =
              page.sections.length > 0
                ? page.sections.map((section) => `- ${section}`).join("\n")
                : "_Sections TBD._";

            return [
              `### ${page.name} (\`${page.path}\`)`,
              "",
              page.description || "_Purpose TBD._",
              "",
              sections,
            ].join("\n");
          })
          .join("\n\n")
      : "_No pages defined yet._";

  const designRows = [
    ["Style", spec.design.style || "TBD"],
    ["Primary color", spec.design.primaryColor || "TBD"],
    ["Typography", spec.design.typography || "TBD"],
    ["Notes", spec.design.notes || "TBD"],
  ]
    .map(([label, value]) => `| ${label} | ${value} |`)
    .join("\n");

  return [
    `# ${spec.projectName}`,
    "",
    "> Live specification drafted by the FDE AI Agent. It updates as the call progresses.",
    "",
    "## Overview",
    "",
    spec.summary || "_The agent is still listening for product context._",
    "",
    "## Goals",
    "",
    bulletList(spec.goals),
    "",
    "## Pages",
    "",
    pages,
    "",
    "## Features",
    "",
    bulletList(spec.features),
    "",
    "## Design Direction",
    "",
    "| Token | Direction |",
    "| --- | --- |",
    designRows,
    "",
    "## Suggested Stack",
    "",
    bulletList(spec.techStack),
    "",
    "## Open Questions",
    "",
    bulletList(spec.openQuestions, "_Nothing blocking right now._"),
    "",
    "---",
    "",
    `_Last updated ${updatedAt.toISOString()}_`,
    "",
  ].join("\n");
}

export function defaultSpecMarkdown(projectName: string): string {
  return renderSpecMarkdown(createEmptyWebsiteSpec(projectName));
}
