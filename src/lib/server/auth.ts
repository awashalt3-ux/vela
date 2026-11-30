import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { getDb, transaction } from "@/lib/server/db";
import { ApiError } from "@/lib/server/errors";
import { LIMITS } from "@/lib/server/validation";
import { can } from "@/lib/utils";
import {
  SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
} from "@/lib/session";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  title: string;
  avatarColor: string;
  kind: "personal" | "team";
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  title: string;
  avatar_color: string;
  password_hash: string;
  kind: "personal" | "team";
}

const AVATAR_COLORS = [
  "indigo",
  "violet",
  "rose",
  "amber",
  "emerald",
  "blue",
  "teal",
  "slate",
  "plum",
];

function nowISO() {
  return new Date().toISOString();
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string) {
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;

  const actual = scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expected, "hex");
  if (actual.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actual, expectedBuffer);
}

/**
 * A valid-looking hash used when the account does not exist, so the login
 * endpoint spends the same time hashing in both cases (no user enumeration
 * through response timing).
 */
const DUMMY_HASH = hashPassword(randomBytes(16).toString("hex"));

function avatarColorFor(email: string) {
  const digest = createHash("sha256").update(email).digest();
  return AVATAR_COLORS[digest[0] % AVATAR_COLORS.length];
}

function mapUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    title: row.title,
    avatarColor: row.avatar_color,
    kind: row.kind ?? "personal",
  };
}

function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function assertEmail(email: string) {
  if (email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "Adresse email invalide.");
  }
}

async function acceptPendingInvites(
  userId: string,
  email: string,
  timestamp: string,
) {
  const db = getDb();
  const invites = await db
    .prepare(
      `select id, workspace_id, role
       from workspace_invites
       where email = ? and accepted_at is null`,
    )
    .all<{
      id: string;
      workspace_id: string;
      role: "owner" | "admin" | "member" | "viewer";
    }>(email);

  if (!invites.length) return;

  for (const invite of invites) {
    await db
      .prepare(
        `insert into workspace_members
           (id, workspace_id, user_id, role, joined_at)
         values (?, ?, ?, ?, ?)
         on conflict (workspace_id, user_id) do nothing`,
      )
      .run(
        randomUUID(),
        invite.workspace_id,
        userId,
        invite.role === "owner" ? "admin" : invite.role,
        timestamp,
      );
    await db
      .prepare("update workspace_invites set accepted_at = ? where id = ?")
      .run(timestamp, invite.id);
  }
}

export async function createSession(userId: string) {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_DURATION_SECONDS * 1000,
  );

  await db
    .prepare(
      `insert into sessions (token_hash, user_id, expires_at, created_at)
       values (?, ?, ?, ?)`,
    )
    .run(tokenHash, userId, expiresAt.toISOString(), now.toISOString());

  await db
    .prepare("delete from sessions where expires_at <= ?")
    .run(now.toISOString());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Cookie persistant : la session survit à la fermeture du navigateur.
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function destroySession() {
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
      `select u.*
       from sessions s
       join users u on u.id = s.user_id
       where s.token_hash = ? and s.expires_at > ?`,
    )
    .get<UserRow>(hashToken(token), nowISO());

  return row ? mapUser(row) : null;
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ApiError(401, "Session expirée. Reconnectez-vous.");
  }
  return user;
}

export async function signupUser(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const db = getDb();
  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const email = normalizeEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";

  if (fullName.length < 2) {
    throw new ApiError(400, "Indiquez votre nom complet.");
  }
  if (fullName.length > LIMITS.name) {
    throw new ApiError(400, "Le nom complet est trop long.");
  }
  assertEmail(email);
  if (password.length < 6) {
    throw new ApiError(400, "Le mot de passe doit contenir au moins 6 caractères.");
  }
  if (password.length > LIMITS.password) {
    throw new ApiError(400, "Le mot de passe est trop long.");
  }

  const existing = await db
    .prepare("select id from users where lower(email) = ?")
    .get<{ id: string }>(email);
  if (existing) {
    throw new ApiError(409, "Un compte existe déjà avec cette adresse email.");
  }

  const id = randomUUID();
  const timestamp = nowISO();

  await transaction(async () => {
    await db
      .prepare(
        `insert into users
           (id, email, full_name, title, avatar_color, password_hash, kind, created_at, updated_at)
         values (?, ?, ?, 'Membre', ?, ?, 'personal', ?, ?)`,
      )
      .run(
        id,
        email,
        fullName,
        avatarColorFor(email),
        hashPassword(password),
        timestamp,
        timestamp,
      );

    await acceptPendingInvites(id, email, timestamp);
  });

  const row = await db
    .prepare("select * from users where id = ?")
    .get<UserRow>(id);
  if (!row) throw new ApiError(500, "Le compte n'a pas pu être créé.");

  await createSession(id);
  return mapUser(row);
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const email = normalizeEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";

  if (password.length > LIMITS.password || email.length > LIMITS.email) {
    throw new ApiError(401, "Email ou mot de passe incorrect.");
  }

  const row = await getDb()
    .prepare("select * from users where lower(email) = ?")
    .get<UserRow>(email);

  if (!row) {
    // Keep the timing identical to an existing account.
    verifyPassword(password, DUMMY_HASH);
    throw new ApiError(401, "Email ou mot de passe incorrect.");
  }

  if (!verifyPassword(password, row.password_hash)) {
    throw new ApiError(401, "Email ou mot de passe incorrect.");
  }

  await transaction(async () => {
    await acceptPendingInvites(row.id, row.email, nowISO());
  });

  await createSession(row.id);
  return mapUser(row);
}

/**
 * Crée un compte d'équipe : un compte partagé (email + mot de passe communs)
 * rattaché à un espace de travail. Plusieurs personnes peuvent s'y connecter.
 * Le compte reste géré par la personne qui l'a créé (rotation du mot de passe).
 */
export async function createTeamAccount(input: {
  actor: AuthUser;
  workspaceId: string;
  fullName: string;
  email: string;
  password: string;
  role: "admin" | "member" | "viewer";
}): Promise<AuthUser> {
  const db = getDb();
  const fullName = input.fullName.trim();
  const email = normalizeEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";

  if (fullName.length < 2) {
    throw new ApiError(400, "Indiquez le nom du compte d'équipe.");
  }
  if (fullName.length > LIMITS.name) {
    throw new ApiError(400, "Le nom est trop long.");
  }
  assertEmail(email);
  if (password.length < 8) {
    throw new ApiError(
      400,
      "Le mot de passe du compte d'équipe doit contenir au moins 8 caractères.",
    );
  }
  if (password.length > LIMITS.password) {
    throw new ApiError(400, "Le mot de passe est trop long.");
  }
  if (!["admin", "member", "viewer"].includes(input.role)) {
    throw new ApiError(400, "Rôle invalide.");
  }

  const membership = await db
    .prepare(
      "select role from workspace_members where workspace_id = ? and user_id = ?",
    )
    .get<{ role: Parameters<typeof can>[0] }>(input.workspaceId, input.actor.id);
  if (!membership || !can(membership.role, "member:manage")) {
    throw new ApiError(403, "Votre rôle ne permet pas cette action.");
  }

  const existing = await db
    .prepare("select id from users where lower(email) = ?")
    .get<{ id: string }>(email);
  if (existing) {
    throw new ApiError(409, "Un compte existe déjà avec cette adresse email.");
  }

  const id = randomUUID();
  const timestamp = nowISO();

  await transaction(async () => {
    await db
      .prepare(
        `insert into users
           (id, email, full_name, title, avatar_color, password_hash, kind, managed_by, created_at, updated_at)
         values (?, ?, ?, 'Compte d''équipe', ?, ?, 'team', ?, ?, ?)`,
      )
      .run(
        id,
        email,
        fullName,
        avatarColorFor(email),
        hashPassword(password),
        input.actor.id,
        timestamp,
        timestamp,
      );

    await db
      .prepare(
        `insert into workspace_members
           (id, workspace_id, user_id, role, joined_at)
         values (?, ?, ?, ?, ?)
         on conflict (workspace_id, user_id) do nothing`,
      )
      .run(randomUUID(), input.workspaceId, id, input.role, timestamp);
  });

  const row = await db
    .prepare("select * from users where id = ?")
    .get<UserRow>(id);
  if (!row) throw new ApiError(500, "Le compte d'équipe n'a pas pu être créé.");
  return mapUser(row);
}

export async function updateTeamAccountPassword(input: {
  actor: AuthUser;
  teamUserId: string;
  password: string;
}) {
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 8) {
    throw new ApiError(400, "Le mot de passe doit contenir au moins 8 caractères.");
  }
  if (password.length > LIMITS.password) {
    throw new ApiError(400, "Le mot de passe est trop long.");
  }

  const row = await getDb()
    .prepare("select id, kind, managed_by from users where id = ?")
    .get<{ id: string; kind: string; managed_by: string | null }>(input.teamUserId);
  if (!row || row.kind !== "team") {
    throw new ApiError(404, "Compte d'équipe introuvable.");
  }
  if (row.managed_by !== input.actor.id) {
    throw new ApiError(403, "Seul le créateur du compte peut le gérer.");
  }

  await getDb()
    .prepare("update users set password_hash = ?, updated_at = ? where id = ?")
    .run(hashPassword(password), nowISO(), input.teamUserId);

  // Invalide les sessions existantes du compte d'équipe.
  await getDb()
    .prepare("delete from sessions where user_id = ?")
    .run(input.teamUserId);
}
