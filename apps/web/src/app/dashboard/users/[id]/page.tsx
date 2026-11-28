import { UserEditorView } from "@/features/users/components/user-editor-view";

type EditUserPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditUserPage({ params }: EditUserPageProps) {
  const { id } = await params;

  return <UserEditorView mode="edit" userId={id} />;
}
