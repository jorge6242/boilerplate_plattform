import { RoleEditorView } from "@/features/roles/components/role-editor-view";

type EditRolePageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditRolePage({ params }: EditRolePageProps) {
  const { id } = await params;

  return <RoleEditorView mode="edit" roleId={id} />;
}
