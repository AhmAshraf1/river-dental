// Single source for the backend base URL (VITE_API_URL is baked in at build time).
export const API: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ?? "http://localhost:3001";
