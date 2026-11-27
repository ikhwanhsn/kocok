"use client";

import { Topbar } from "@/components/dashboard/topbar";

export function PageShell({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <>
      <Topbar title={title} description={description} />
      <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {actions && (
          <div className="mb-5 flex flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        )}
        {children}
      </div>
    </>
  );
}
