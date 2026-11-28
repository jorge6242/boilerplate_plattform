import { Button } from "./button";

type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  const lastPage = Math.max(totalPages, 1);

  return (
    <nav className="pagination" aria-label="Paginación de usuarios">
      <Button
        aria-label="Página anterior"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Anterior
      </Button>
      <span aria-live="polite">Página {page} de {lastPage}</span>
      <Button
        aria-label="Página siguiente"
        disabled={page >= lastPage}
        onClick={() => onPageChange(page + 1)}
      >
        Siguiente
      </Button>
    </nav>
  );
}
