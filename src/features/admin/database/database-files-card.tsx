import { FolderOpen } from "@/components/icons";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { plural } from "@/lib/format";
import type { DatabaseStats } from "@/types";
import { formatBytes, isSectionError, levelOf } from "./database-format";
import { HelpNote, LevelPill, SectionError, SectionNotice, UsageBar } from "./database-parts";

/** Los archivos (historias clínicas, comprobantes, logos y fotos), aparte: no cuentan en la base. */
export function DatabaseFilesCard({ files }: { files: DatabaseStats["files"] }) {
  const share = files && !isSectionError(files) ? files.totalBytes / files.limitBytes : 0;
  const level = levelOf(share);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="inline-flex items-center gap-2">
          <FolderOpen className="size-4 text-muted-foreground" aria-hidden /> Los archivos
        </CardTitle>
        {files && !isSectionError(files) && (
          <CardAction>
            <LevelPill level={level} />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {files === null ? (
          <SectionNotice
            title="No disponible"
            description="Esta base no tiene Supabase Storage (en local los archivos van a una carpeta del equipo)."
          />
        ) : isSectionError(files) ? (
          <SectionError message={files.error} />
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-2xl font-bold tabular-nums">
                {formatBytes(files.totalBytes)} <span className="text-base font-medium text-muted-foreground">de {formatBytes(files.limitBytes)}</span>
              </p>
              <UsageBar share={share} level={level} label="Lo que ocupan los archivos frente a su tope" />
              {files.buckets.length > 0 ? (
                <ul className="space-y-0.5 text-xs text-muted-foreground">
                  {files.buckets.map((bucket) => (
                    <li key={bucket.bucket} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">{bucket.label}</span>
                      <span className="shrink-0 tabular-nums">
                        {formatBytes(bucket.bytes)} · {plural(bucket.files, "archivo", "archivos")}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Todavía no hay archivos.</p>
              )}
            </div>
            <HelpNote>
              No cuentan en la base: Supabase los guarda aparte, con su propio tope.{" "}
              {level === "ok" ? "No hay que hacer nada." : "Se acercan al tope: los comprobantes se borran solos a los 3 meses; si sigue subiendo, toca un plan mayor."}
            </HelpNote>
          </>
        )}
      </CardContent>
    </Card>
  );
}
