import Link from "next/link";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

type BreadcrumbsProps = {
  items: readonly BreadcrumbItem[];
};

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Ruta de navegación">
      <ol className="breadcrumbs">
        {items.map((item, index) => (
          <BreadcrumbEntry
            key={`${item.label}-${index}`}
            item={item}
            isLast={index === items.length - 1}
          />
        ))}
      </ol>
    </nav>
  );
}

function BreadcrumbEntry({ item, isLast }: { item: BreadcrumbItem; isLast: boolean }) {
  if (!isLast && item.href) {
    return (
      <li className="breadcrumb-item">
        <Link href={item.href} className="breadcrumb-link">{item.label}</Link>
        <span aria-hidden="true" className="breadcrumb-separator">/</span>
      </li>
    );
  }

  return (
    <li className="breadcrumb-item">
      <span aria-current={isLast ? "page" : undefined} className="breadcrumb-current">
        {item.label}
      </span>
      {!isLast ? <span aria-hidden="true" className="breadcrumb-separator">/</span> : null}
    </li>
  );
}
