import { lazy, Suspense } from "react";
import { Center, Loader } from "@mantine/core";
import { useCustomTemplates } from "../use-custom-templates";

const CustomTemplateList = lazy(() => import("./template-list"));
const CustomTemplateEditor = lazy(() => import("./template-editor"));
const OfficialTemplateList = lazy(
  () => import("@/ee/template/pages/template-list"),
);
const OfficialTemplateEditor = lazy(
  () => import("@/ee/template/pages/template-editor"),
);

function PageFallback() {
  return (
    <Center h="50vh">
      <Loader size="sm" />
    </Center>
  );
}

export function TemplateListRoute() {
  const customTemplates = useCustomTemplates();
  const Page = customTemplates ? CustomTemplateList : OfficialTemplateList;

  return (
    <Suspense fallback={<PageFallback />}>
      <Page />
    </Suspense>
  );
}

export function TemplateEditorRoute() {
  const customTemplates = useCustomTemplates();
  const Page = customTemplates ? CustomTemplateEditor : OfficialTemplateEditor;

  return (
    <Suspense fallback={<PageFallback />}>
      <Page />
    </Suspense>
  );
}
