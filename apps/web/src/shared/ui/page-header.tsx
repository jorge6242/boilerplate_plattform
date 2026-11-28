import type { ReactNode } from "react";

import { Breadcrumbs, type BreadcrumbItem } from "./breadcrumbs";

type PageHeaderProps = {
  titleId: string;
  title: string;
  breadcrumbs: readonly BreadcrumbItem[];
  action?: ReactNode;
};

export function PageHeader({ titleId, title, breadcrumbs, action }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="editor-header">
        <Breadcrumbs items={breadcrumbs} />
        <h1 id={titleId}>{title}</h1>
      </div>
      {action ?? null}
    </header>
  );
}
