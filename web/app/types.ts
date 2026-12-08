// Shapes returned by the Express API (api/src/server.ts, api/src/search.ts).
export type Route = { member_id: number; member: string; strength: number; messages: number; warm: number; offline_tie: number; connected_on?: string; direct?: boolean };
export type Result = { id: number; name: string; headline?: string; position?: string; company?: string; location?: string; score: number; why: string; best_route?: Route; routes: Route[] };
export type Parsed = { keywords: string[]; company: string | null; location: string | null; criteria: string };
export type SearchResponse = { q: string; mode?: "llm" | "rules"; parsed: Parsed; candidates?: number; results: Result[] };
export type Member = { id: number; name: string; headline?: string; location?: string; network_size: number };
export type Experience = { company: string; title: string; start?: string; end?: string; location?: string };
export type Person = {
  id: number; name: string; headline?: string; location?: string; about?: string; company?: string; position?: string;
  role_source?: string; role_as_of?: string; skills: string[]; education: unknown[]; experience: Experience[]; routes: Route[];
};
export type Health = { people: number; connectors: number; edges: number };
