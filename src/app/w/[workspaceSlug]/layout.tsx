import { WorkspaceProvider } from "@/components/workspace-provider";
import { AppShell } from "@/components/layout/app-shell";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;

  return (
    <WorkspaceProvider slug={workspaceSlug}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
