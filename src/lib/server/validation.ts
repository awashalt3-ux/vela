import { ApiError } from "@/lib/server/errors";

/**
 * Small runtime-validation helpers used by the RPC layer.
 *
 * The client is never trusted: every value that lands in the database goes
 * through one of these helpers so malformed payloads fail with a 400 instead
 * of an opaque SQLite constraint error (or, worse, get persisted as-is).
 */

export const LIMITS = {
  name: 100,
  shortText: 200,
  description: 20_000,
  comment: 10_000,
  label: 60,
  email: 254,
  password: 200,
  attachmentName: 180,
  invitesPerRequest: 50,
  notificationIds: 500,
} as const;

export type UnknownRecord = Record<string, unknown>;

export function asRecord(value: unknown, field = "requête"): UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  return value as UnknownRecord;
}

function cleanString(value: string, field: string, min: number, max: number) {
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw new ApiError(400, `Le champ ${field} est trop court.`);
  }
  if (trimmed.length > max) {
    throw new ApiError(400, `Le champ ${field} est trop long (${max} caractères max).`);
  }
  return trimmed;
}

export function requireString(
  value: unknown,
  field: string,
  min: number = 1,
  max: number = LIMITS.shortText,
) {
  if (typeof value !== "string") {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  return cleanString(value, field, min, max);
}

export function optionalString(
  value: unknown,
  field: string,
  max: number = LIMITS.description,
) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  if (value.length > max) {
    throw new ApiError(400, `Le champ ${field} est trop long (${max} caractères max).`);
  }
  return value;
}

export function enumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  return value as T;
}

export function optionalEnumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
  fallback: T,
): T {
  if (value === undefined || value === null) return fallback;
  return enumValue(value, allowed, field);
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function hexColor(value: unknown, field: string): string {
  if (typeof value !== "string" || !HEX_COLOR.test(value.trim())) {
    throw new ApiError(400, `Le champ ${field} doit être une couleur hexadécimale.`);
  }
  return value.trim().toLowerCase();
}

export function optionalHexColor(
  value: unknown,
  field: string,
  fallback: string,
): string {
  if (value === undefined || value === null) return fallback;
  return hexColor(value, field);
}

export function optionalIdList(value: unknown, field: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  if (value.length > 100) {
    throw new ApiError(400, `Trop d'éléments dans le champ ${field}.`);
  }
  const ids = value.filter((item): item is string => typeof item === "string");
  if (ids.length !== value.length) {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  return Array.from(new Set(ids));
}

export function optionalId(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 100) {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  return value;
}

export function finiteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  return value;
}

const MIME_TYPE = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/;

/**
 * Types a browser may execute/render actively. They are stored as opaque
 * binary so a downloaded file can never be interpreted as a page.
 */
const ACTIVE_MIME_TYPE =
  /^(text\/html|application\/xhtml\+xml|image\/svg\+xml|(application|text)\/xml|(application|text)\/(java|ecma)script)$/;

export function sanitizeMimeType(value: unknown) {
  if (typeof value !== "string") return "application/octet-stream";
  const mime = value.trim().toLowerCase();
  if (!MIME_TYPE.test(mime) || ACTIVE_MIME_TYPE.test(mime)) {
    return "application/octet-stream";
  }
  return mime;
}

export function asDateColumn(value: unknown, field = "date"): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new ApiError(400, `Le champ ${field} est invalide.`);
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) {
    throw new ApiError(400, `Le champ ${field} doit être une date valide.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new ApiError(400, `Le champ ${field} doit être une date valide.`);
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}
