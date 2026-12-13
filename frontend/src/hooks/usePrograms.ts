import { useMemo } from "react";
import { useApi } from "./useApi";

export interface ProgramView {
  id: string;
  title: string;
  subtitle: string;
  duration: string;
  caseMinimum: number;
  price: number;
  level: string;
  destination: string;
  destinationId: string | null;
  instructor: string;
  nextDate: string;
  description: string;
  includes: string[];
  badge: string | null;
}

// Adapts GET /programs rows (snake_case + destinations join) to the shape the pages use.
export function usePrograms() {
  const { data, loading, error, refetch } = useApi<any[]>("/programs");
  const programs = useMemo<ProgramView[]>(
    () =>
      (data ?? []).map((p) => {
        const d = Array.isArray(p.destinations) ? p.destinations[0] : p.destinations;
        const min = p.case_minimum ?? 0;
        return {
          id: p.id,
          title: p.title,
          subtitle: p.subtitle ?? "",
          duration: p.duration ?? "",
          caseMinimum: min,
          price: Number(p.price ?? 0),
          level: p.level ?? "All Levels",
          destination: d ? `${d.city}, ${d.country}` : "",
          destinationId: p.destination_id ?? d?.id ?? null,
          instructor: p.instructor ?? "",
          nextDate: p.next_date ?? "",
          description: p.description ?? "",
          includes: [
            `Minimum ${min} supervised live cases`,
            "Concierge logistics package",
            "CE certificate",
            "Case log summary",
          ],
          badge: p.badge ?? null,
        };
      }),
    [data],
  );
  return { programs, loading, error, refetch };
}
