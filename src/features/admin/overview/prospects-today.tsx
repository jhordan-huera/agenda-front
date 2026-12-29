import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/queries/query-keys";
import { data } from "@/lib/data";
import { dailyList } from "@/lib/prospects";
import type { ISODate } from "@/types";
import { readSkipped, skipMark } from "../prospects/skipped-today";
import { useProspectsOnce } from "../prospects/use-prospects";
import { ProspectsLink } from "./prospects-link";

/** Cuántos prospectos faltan por escribir hoy (spec 079), con las mismas reglas que la lista. Si no se sabe, el enlace va sin número. */
export default function ProspectsToday({ today }: { today: ISODate }) {
  const prospects = useProspectsOnce();
  const optOuts = useQuery({ queryKey: queryKeys.admin.prospectOptOuts, queryFn: () => data.admin.listProspectOptOuts() });
  const book = prospects.data?.book;
  const daily = book?.options.daily;
  if (!book || !daily || !optOuts.data) return <ProspectsLink />;
  const skipped = readSkipped(today);
  const { pending } = dailyList(book, daily, today, { optOuts: optOuts.data, skipped: (prospect) => skipped.includes(skipMark(prospect)) });
  return <ProspectsLink count={pending.length} />;
}
