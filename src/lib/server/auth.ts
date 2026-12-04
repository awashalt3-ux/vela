import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { getDb, transaction } from "@/lib/server/db";
import { createWorkspaceForUser } from "@/lib/server/bootstrap";
import { ApiError } from "@/lib/server/errors";
import { LIMITS } from "@/lib/server/validation";
import { SESSION_COOKIE, SESSION_DURATION_SECONDS } from "@/lib/session";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;

export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  title: string;
  avatarColor: string;
  kind: "personal" | "team";
}

interface UserRow {
  id: string;
  email: string;
  username: string | null;
  full_name: string;
  title: string;
  avatar_color: string;
  password_hash: string;
  kind: "personal" | "team";
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Session persistante : on ne se reconnecte pas à chaque visite.
    maxAge: SESSION_DURATION_SECONDS,
  };
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string) {
  const [scheme, salt, digest] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !digest) return false;
  const expected = Buffer.from(digest, "hex");
  const derived = await scrypt(password, salt, KEY_LENGTH);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function mapUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    username: row.username ?? null,
    fullName: row.full_name,
    title: row.title,
    avatarColor: row.avatar_color,
    kind: row.kind ?? "personal",
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_.-]{2,31}$/;
const MIN_PASSWORD_LENGTH = 8;

export interface RegisterInput {
  email?: unknown;
  username?: unknown;
  password?: unknown;
  fullName?: unknown;
}

/** Normalise et valide une adresse email. */
export function requireEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!EMAIL_PATTERN.test(email) || email.length > LIMITS.email) {
    throw new ApiError(400, "Adresse email invalide.");
  }
  return email;
}

/** Normalise et valide un pseudo (identifiant public, unique). */
export function requireUsername(value: unknown) {
  const username =
    typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!USERNAME_PATTERN.test(username)) {
    throw new ApiError(
      400,
      "Le pseudo doit faire 3 à 32 caractères : lettres, chiffres, point, tiret ou souligné.",
    );
  }
  return username;
}

function requirePassword(value: unknown) {
  const password = typeof value === "string" ? value : "";
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new ApiError(
      400,
      `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`,
    );
  }
  if (password.length > LIMITS.password) {
    throw new ApiError(400, "Le mot de passe est trop long.");
  }
  return password;
}

function requireDisplayName(value: unknown, fallback: string) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name) return fallback;
  if (name.length > LIMITS.name) {
    throw new ApiError(400, "Le nom est trop long.");
  }
  return name;
}

async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_DURATION_SECONDS * 1000,
  ).toISOString();

  await getDb()
    .prepare(
      `insert into sessions (token_hash, user_id, expires_at, created_at)
       values (?, ?, ?, ?)`,
    )
    .run(hashToken(token), userId, expiresAt, now.toISOString());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, cookieOptions());
}

/** Crée un compte et son espace de travail personnel, puis ouvre la session. */
export async function registerAccount(input: RegisterInput) {
  const email = requireEmail(input.email);
  const username = requireUsername(input.username);
  const password = requirePassword(input.password);
  const fullName = requireDisplayName(input.fullName, username);

  const db = getDb();
  const existing = await db
    .prepare(
      `select 1 as ok from users
       where lower(email) = ? or lower(username) = ?
       limit 1`,
    )
    .get<{ ok: number }>(email, username);
  if (existing) {
    throw new ApiError(409, "Un compte utilise déjà cet email ou ce pseudo.");
  }

  const id = randomBytes(16).toString("hex");
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  // Une seule transaction : si l'espace de travail ne peut pas être créé, le
  // compte ne doit pas rester derrière lui — sans quoi l'email serait pris et
  // la personne se retrouverait sans espace, sans pouvoir réessayer.
  await transaction(async () => {
    await db
      .prepare(
        `insert into users
           (id, email, username, full_name, title, avatar_color, password_hash, kind, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, 'personal', ?, ?)`,
      )
      .run(
        id,
        email,
        username,
        fullName,
        "Membre",
        "indigo",
        passwordHash,
        now,
        now,
      );

    await createWorkspaceForUser(id);
  });

  await startSession(id);

  return { id, username, email };
}

/** Connexion par email ou pseudo. */
export async function loginAccount(input: {
  identifier?: unknown;
  password?: unknown;
}) {
  const identifier =
    typeof input.identifier === "string"
      ? input.identifier.trim().toLowerCase()
      : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!identifier || !password) {
    throw new ApiError(400, "Identifiant et mot de passe requis.");
  }

  const row = await getDb()
    .prepare(
      `select * from users
       where lower(email) = ? or lower(username) = ?
       limit 1`,
    )
    .get<UserRow>(identifier, identifier);

  if (!row) {
    // Même message que pour un mot de passe faux : ne révèle pas l'existence
    // d'un compte.
    throw new ApiError(401, "Identifiant ou mot de passe incorrect.");
  }

  if (row.password_hash === "!shared-access") {
    throw new ApiError(
      403,
      "Ce profil date de l'ancien accès partagé. Créez un compte avec un autre pseudo.",
    );
  }

  if (!(await verifyPassword(password, row.password_hash))) {
    throw new ApiError(401, "Identifiant ou mot de passe incorrect.");
  }

  await getDb()
    .prepare("delete from sessions where expires_at <= ?")
    .run(new Date().toISOString());

  await startSession(row.id);
  return { id: row.id, username: row.username };
}

/** Ferme la session courante. */
export async function logoutAccount() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await getDb()
      .prepare("delete from sessions where token_hash = ?")
      .run(hashToken(token));
  }
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = await getDb()
    .prepare(
      `select u.*, s.expires_at
       from sessions s
       join users u on u.id = s.user_id
       where s.token_hash = ?
       limit 1`,
    )
    .get<UserRow & { expires_at: string }>(hashToken(token));

  if (!row) return null;

  if (row.expires_at <= new Date().toISOString()) {
    await getDb()
      .prepare("delete from sessions where token_hash = ?")
      .run(hashToken(token));
    return null;
  }

  return mapUser(row);
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ApiError(401, "Connectez-vous pour continuer.");
  }
  return user;
}
