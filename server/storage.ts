/** What the API needs from a database. storage-sqlite.ts implements it today. schema.postgres.sql holds the PostGIS tables for a later version.
 *  Every method is one atomic step, so a networked database can use one transaction per call. */
import type { Correction, CorrectionInput } from '#corrections';

export type Role = 'player' | 'editor' | 'admin';
export interface User { id: string; name: string; role: Role; created: string }
export interface Save { rev: number; updated: string; profile: unknown }
export type OverrideState = 'draft' | 'approved' | 'rejected' | 'published';
export interface OverrideRow { id: string; state: OverrideState; rev: number; authorId: string | null; created: string; updated: string; body: Correction }
export type ReportState = 'open' | 'confirmed' | 'resolved' | 'rejected';
export interface Report { id: string; at: string; state: ReportState; kind: string; note: string; lon: number; lat: number; src: string | null; mapVersion: string; reply: string }
export interface AuditRow { id: number; at: string; actor: string; actorId: string; action: string; entity: string; entityId: string; before: unknown; after: unknown; reason: string }
export interface CorrectionRelease { id: number; at: string; by: string; kind: 'baseline' | 'publish' | 'rollback'; reason: string; restores: number | null; count: number }
export interface MapRelease { version: string; seen: string; manifest: unknown }
export interface RulesVersion { version: string; at: string; by: string; reason: string; current: boolean }
export interface MissionRow { id: string; rev: number; updated: string; mission: unknown }
export interface Metric { day: string; tier: string; renderer: string; fpsP50: number; fpsP5: number; tileLoadMs: number }

/** Who did it and why. Goes into the audit table with every change. */
export interface Act { actorId: string; at: string; reason: string }
/** Why a change did not happen. */
export type Refusal = 'missing' | 'stale' | 'state' | 'exists' | 'empty' | 'drift';
export type Result<T> = { ok: true; value: T } | { ok: false; why: Refusal };
/** Reads and replaces the corrections file. Both run inside the storage transaction, so they must be synchronous. */
export interface CorrectionsFile { read(): Correction[]; write(list: Correction[]): void }

export interface Storage {
  createUser(u: User, hash: string): Promise<boolean>;
  findLogin(name: string): Promise<{ user: User; hash: string } | null>;
  setRole(name: string, role: Role): Promise<boolean>;
  countAdmins(): Promise<number>;
  /** Removes the account, saves, sessions and reports. */
  deleteUser(id: string): Promise<void>;
  exportUser(id: string): Promise<{ save: Save | null; reports: Report[]; sessions: { created: string; expires: string }[] }>;
  addSession(tokenHash: string, userId: string, created: string, expires: string): Promise<void>;
  sessionUser(tokenHash: string, now: string): Promise<User | null>;
  dropSession(tokenHash: string): Promise<void>;
  /** Deletes expired sessions and metric samples older than the given day. */
  prune(now: string, metricsBefore: string): Promise<void>;

  getSave(userId: string): Promise<Save | null>;
  /** Writes only when the stored revision equals baseRev. Returns the new save, or the stored one on conflict. */
  putSave(userId: string, baseRev: number, profile: Record<string, unknown>, updated: string): Promise<{ ok: boolean; save: Save | null }>;

  addReport(r: Omit<Report, 'state' | 'reply'>, userId: string | null): Promise<void>;
  listReports(state: ReportState | null, limit: number): Promise<Report[]>;
  patchReport(id: string, change: { state?: ReportState; reply?: string }, act: Act): Promise<Report | null>;

  listOverrides(state: OverrideState | null): Promise<OverrideRow[]>;
  getOverride(id: string): Promise<OverrideRow | null>;
  createOverride(c: Correction, act: Act): Promise<OverrideRow>;
  editOverride(id: string, rev: number, input: CorrectionInput, act: Act): Promise<Result<OverrideRow>>;
  moveOverride(id: string, rev: number, to: OverrideState, act: Act): Promise<Result<OverrideRow>>;
  /** Hides the row for good. The id and the history stay. */
  deleteOverride(id: string, rev: number, act: Act): Promise<Result<null>>;
  /** Copies the file into the database when the database has not seen it yet. */
  adoptCorrections(file: CorrectionsFile, at: string): Promise<void>;
  /** True when someone changed the file by hand since the last release. */
  correctionsDrift(file: CorrectionsFile): Promise<boolean>;
  publish(file: CorrectionsFile, acceptDrift: boolean, act: Act): Promise<Result<CorrectionRelease>>;
  rollback(release: number, file: CorrectionsFile, act: Act): Promise<Result<CorrectionRelease>>;
  listCorrectionReleases(): Promise<CorrectionRelease[]>;
  /** Corrections in the newest release made at or before the given time. Falls back to the oldest release. */
  correctionsAt(at: string): Promise<Correction[]>;

  noteMapRelease(version: string, hash: string, manifest: unknown, at: string): Promise<void>;
  listMapReleases(): Promise<MapRelease[]>;

  listMissions(): Promise<MissionRow[]>;
  putMission(id: string, rev: number, mission: unknown, act: Act): Promise<Result<MissionRow>>;
  deleteMission(id: string, rev: number, act: Act): Promise<Result<null>>;

  getRules(version: string | null): Promise<{ version: string; data: unknown } | null>;
  listRules(): Promise<RulesVersion[]>;
  addRules(version: string, data: unknown, act: Act): Promise<Result<RulesVersion>>;

  addMetric(m: Metric): Promise<void>;
  metricsSince(day: string, limit: number): Promise<Metric[]>;

  audit(q: { entity?: string; entityId?: string; before?: number; limit: number }): Promise<AuditRow[]>;
  close(): void;
}

/** Allowed moves. Content edits are allowed in every state but published, and always return the row to draft. */
export const MOVES: Record<OverrideState, OverrideState[]> = { draft: ['approved', 'rejected'], approved: ['draft', 'rejected'], rejected: ['draft'], published: ['rejected'] };
