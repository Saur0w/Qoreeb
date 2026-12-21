import { defineArrayMember, defineField, defineType } from "sanity";

export const projectType = defineType({
  name: "project",
  title: "Project",
  type: "document",
  fields: [
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      description: "Project name shown on the landing card and case study.",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      description: "URL path under /case-study/<slug>.",
      options: {
        source: "title",
        maxLength: 96,
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "order",
      title: "Order",
      type: "number",
      description: "Display order on the landing gallery (1, 2, 3, ...).",
      initialValue: 1,
    }),
    defineField({
      name: "coverImage",
      title: "Landing Cover Image",
      type: "image",
      description: "Image shown on the landing gallery card (front of flip).",
      options: {
        hotspot: true,
      },
      fields: [
        defineField({
          name: "alt",
          title: "Alt text",
          type: "string",
        }),
      ],
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "zoom",
      title: "Card Image Zoom",
      type: "number",
      description: "Optional zoom factor for the landing card (e.g. 2.75).",
    }),
    defineField({
      name: "objectPosition",
      title: "Card Object Position",
      type: "string",
      description: 'CSS object-position, e.g. "50% 4%".',
    }),
    defineField({
      name: "zoomOrigin",
      title: "Card Zoom Origin",
      type: "string",
      description: 'CSS transform-origin for zoom, e.g. "50% 10%".',
    }),
    defineField({
      name: "heroLayout",
      title: "Hero Layout",
      type: "string",
      options: {
        list: [
          { title: "Wide", value: "wide" },
          { title: "Center", value: "center" },
        ],
        layout: "radio",
      },
      initialValue: "wide",
    }),
    defineField({
      name: "heroAspectRatio",
      title: "Hero Aspect Ratio",
      type: "string",
      description: 'CSS aspect-ratio, e.g. "16 / 9" or "16 / 10".',
    }),
    defineField({
      name: "heroImage",
      title: "Case Study Hero Image (Back of Flip)",
      type: "image",
      description:
        "Image shown on the back of the flip and as the hero poster (used when no Hero Video is uploaded).",
      options: {
        hotspot: true,
      },
      fields: [
        defineField({
          name: "alt",
          title: "Alt text",
          type: "string",
        }),
      ],
    }),
    defineField({
      name: "heroVideo",
      title: "Case Study Hero Video (MP4)",
      type: "file",
      description: "Optional MP4 video played on the back of the flip.",
      options: {
        accept: "video/mp4,video/webm",
      },
    }),
    defineField({
      name: "meta",
      title: "Metadata Rows",
      type: "array",
      of: [
        defineArrayMember({
          type: "object",
          name: "metaRow",
          fields: [
            defineField({
              name: "label",
              title: "Label",
              type: "string",
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "lines",
              title: "Lines",
              type: "array",
              of: [defineArrayMember({ type: "string" })],
              validation: (rule) => rule.required().min(1),
            }),
          ],
          preview: {
            select: { title: "label", lines: "lines" },
            prepare({ title, lines }) {
              return {
                title,
                subtitle: Array.isArray(lines) ? lines.join(", ") : "",
              };
            },
          },
        }),
      ],
    }),
    defineField({
      name: "dev",
      title: "Developer Credit",
      type: "object",
      fields: [
        defineField({ name: "name", title: "Name", type: "string" }),
        defineField({ name: "href", title: "Link", type: "string" }),
      ],
    }),
    defineField({
      name: "liveSiteHref",
      title: "Live Site URL",
      type: "string",
    }),
    defineField({
      name: "sections",
      title: "Case Study Sections",
      type: "array",
      of: [
        defineArrayMember({
          type: "object",
          name: "caseStudySection",
          fields: [
            defineField({
              name: "id",
              title: "Section ID",
              type: "string",
              description: 'Anchor id, e.g. "summary" or "the-before".',
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "label",
              title: "Label",
              type: "string",
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "indented",
              title: "Indented in Nav",
              type: "boolean",
              initialValue: false,
            }),
            defineField({
              name: "entries",
              title: "Entries",
              type: "array",
              of: [
                defineArrayMember({
                  type: "object",
                  name: "storyEntry",
                  fields: [
                    defineField({
                      name: "subheading",
                      title: "Subheading",
                      type: "string",
                    }),
                    defineField({
                      name: "body",
                      title: "Body",
                      type: "text",
                      rows: 4,
                      validation: (rule) => rule.required(),
                    }),
                  ],
                  preview: {
                    select: { title: "subheading", subtitle: "body" },
                    prepare({ title, subtitle }) {
                      return {
                        title: title || "Paragraph",
                        subtitle,
                      };
                    },
                  },
                }),
              ],
            }),
          ],
          preview: {
            select: { title: "label", subtitle: "id" },
          },
        }),
      ],
    }),
  ],
  orderings: [
    {
      title: "Order (Asc)",
      name: "orderAsc",
      by: [{ field: "order", direction: "asc" }],
    },
  ],
  preview: {
    select: {
      title: "title",
      order: "order",
      media: "coverImage",
    },
    prepare({ title, order, media }) {
      const idx =
        typeof order === "number" ? `(${String(order).padStart(2, "0")}) ` : "";
      return {
        title: `${idx}${title}`,
        media,
      };
    },
  },
});
