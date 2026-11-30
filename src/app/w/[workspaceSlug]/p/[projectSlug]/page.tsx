import { ProjectView } from "@/components/projects/project-view";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectSlug: string }>;
}) {
  const { projectSlug } = await params;
  return <ProjectView projectSlug={projectSlug} />;
}
