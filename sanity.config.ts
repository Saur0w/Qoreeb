"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { dataset, projectId } from "./src/sanity/env";
import { schema } from "./src/sanity/schemaTypes";

export default defineConfig({
  basePath: "/admin",
  name: "qoreeb-studio",
  title: "Qoreeb CMS",
  projectId,
  dataset,
  schema,
  plugins: [structureTool()],
});
