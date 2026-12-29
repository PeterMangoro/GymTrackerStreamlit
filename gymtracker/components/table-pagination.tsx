"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

export function pageCount(totalItems: number, pageSize: number) {
  return Math.max(1, Math.ceil(totalItems / pageSize) || 1);
}

export function clampPage(page: number, totalItems: number, pageSize: number) {
  return Math.min(Math.max(1, page), pageCount(totalItems, pageSize));
}

export function slicePage<T>(items: T[], page: number, pageSize: number) {
  const safePage = clampPage(page, items.length, pageSize);
  const start = (safePage - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

export function useTablePagination(
  totalItems: number,
  pageSize: number,
  resetKey: string,
) {
  const [page, setPage] = useState(1);
  const [seenResetKey, setSeenResetKey] = useState(resetKey);

  if (resetKey !== seenResetKey) {
    setSeenResetKey(resetKey);
    setPage(1);
  }

  const safePage = clampPage(
    resetKey !== seenResetKey ? 1 : page,
    totalItems,
    pageSize,
  );

  return {
    page: safePage,
    setPage,
    pageSize,
  };
}

export function TablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}) {
  if (totalItems <= pageSize) {
    return null;
  }

  const safePage = clampPage(page, totalItems, pageSize);
  const pages = pageCount(totalItems, pageSize);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <p className="tabular-nums">
        Showing {start}–{end} of {totalItems}
      </p>
      <div className="flex items-center gap-2">
        <p className="tabular-nums">
          Page {safePage} of {pages}
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={safePage >= pages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
