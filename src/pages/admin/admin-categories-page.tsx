import { Plus } from "@/components/icons";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoriesCharts } from "@/features/admin/categories/categories-charts";
import { CategoriesTable } from "@/features/admin/categories/categories-table";
import { CategoryCard } from "@/features/admin/category-card";
import { CategoryFormDialog } from "@/features/admin/category-form-dialog";
import { useAdminBusinesses, useAdminCategories, useDeleteCategory } from "@/hooks/queries/use-admin";
import { getErrorMessage } from "@/lib/data";
import type { AdminBusinessCategory } from "@/types";

/** Categorías de negocio (base de datos): las que eligen los negocios al registrarse. */
export default function AdminCategoriesPage() {
  const categories = useAdminCategories();
  const businesses = useAdminBusinesses();
  const deleteCategory = useDeleteCategory();
  const [editing, setEditing] = useState<{ open: boolean; category: AdminBusinessCategory | null }>({
    open: false,
    category: null,
  });
  const [deleting, setDeleting] = useState<AdminBusinessCategory | null>(null);

  return (
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Categorías" />
      <PageHeader
        title="Categorías"
        description="Los tipos de negocio que se eligen al registrarse."
        actions={
          <Button size="lg" onClick={() => setEditing({ open: true, category: null })}>
            <Plus /> Nueva categoría
          </Button>
        }
      />

      {categories.isError ? (
        <ErrorState onRetry={() => categories.refetch()} />
      ) : categories.isPending || businesses.isPending ? (
        <>
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </>
      ) : (
        <>
          {/* Sin la lista de negocios sólo faltan las citas. */}
          <CategoriesCharts categories={categories.data} businesses={businesses.data ?? []} />
          <div className="@max-[46rem]:hidden">
            <CategoriesTable categories={categories.data} onEdit={(category) => setEditing({ open: true, category })} onDelete={setDeleting} />
          </div>
          <ul className="panel-rise grid grid-cols-1 gap-3 sm:gap-4 @[34rem]:grid-cols-2 @[46rem]:hidden">
            {categories.data.map((category) => (
              <li key={category.id}>
                <CategoryCard category={category} onEdit={() => setEditing({ open: true, category })} onDelete={() => setDeleting(category)} />
              </li>
            ))}
          </ul>
        </>
      )}

      <CategoryFormDialog
        open={editing.open}
        category={editing.category}
        onOpenChange={(open) => setEditing((current) => ({ ...current, open }))}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`¿Eliminar la categoría ${deleting?.name ?? ""}?`}
        description="Ningún negocio la usa. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteCategory.mutateAsync(deleting.id);
            toast.success("Categoría eliminada");
          } catch (error) {
            toast.error(getErrorMessage(error));
            throw error;
          }
        }}
      />
    </div>
  );
}
