"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Select } from "@/shared/ui/select";

import type { UserStatus } from "../services/users.service";

type UsersFiltersProps = {
  search: string;
  status: UserStatus;
  onSearch: (search: string) => void;
  onStatusChange: (status: UserStatus) => void;
};

export function UsersFilters({ search, status, onSearch, onStatusChange }: UsersFiltersProps) {
  const [draft, setDraft] = useState(search);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(draft.trim());
  }

  return (
    <form className="users-filters" role="search" onSubmit={applySearch}>
      <label htmlFor="users-search">Buscar usuarios</label>
      <Input id="users-search" type="search" value={draft} onChange={(event) => setDraft(event.target.value)} />
      <Button type="submit">Aplicar búsqueda</Button>
      <label htmlFor="users-status">Estado</label>
      <Select id="users-status" value={status} onChange={(event) => onStatusChange(event.target.value as UserStatus)}>
        <option value="all">Todos</option>
        <option value="active">Activos</option>
        <option value="inactive">Inactivos</option>
      </Select>
    </form>
  );
}
