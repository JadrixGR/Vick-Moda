import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";
import { query } from "@/lib/db.server";
import type { User } from "@/lib/models";

const COOKIE_NAME = "vick_session";
const SESSION_DAYS = 30;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function bootstrapAdmin(): Promise<void> {
  const email = process.env["ADMIN_EMAIL"];
  const password = process.env["ADMIN_PASSWORD"];
  if (!email || !password || password.length < 10) return;
  const normalized = normalizeEmail(email);
  const existing = await query<{ id: string; role: string }>(
    "SELECT id, role FROM users WHERE email = $1",
    [normalized],
  );
  if (existing.rows[0]) {
    await query(
      "UPDATE users SET role = 'admin', password_hash = $1, updated_at = now() WHERE id = $2",
      [hashPassword(password), existing.rows[0].id],
    );
    return;
  }
  await query(
    "INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, 'admin')",
    [normalized, hashPassword(password), "Administradora Vick Moda"],
  );
}

async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [
    hashToken(token),
    userId,
    expires,
  ]);
  setCookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env["NODE_ENV"] === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function getCurrentUserServer(): Promise<User | null> {
  const token = getCookie(COOKIE_NAME);
  if (!token) return null;
  const result = await query<User>(
    `SELECT u.id, u.email, u.full_name, u.phone, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)],
  );
  return result.rows[0] ?? null;
}

export async function signInServer(email: string, password: string): Promise<User> {
  await bootstrapAdmin();
  const result = await query<User & { password_hash: string }>(
    "SELECT id, email, full_name, phone, role, password_hash FROM users WHERE email = $1",
    [normalizeEmail(email)],
  );
  const user = result.rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new Error("Correo o contraseña incorrectos.");
  }
  await createSession(user.id);
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    phone: user.phone,
    role: user.role,
  };
}

export async function signUpServer(input: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}): Promise<User> {
  const email = normalizeEmail(input.email);
  try {
    const result = await query<User>(
      `INSERT INTO users (email, password_hash, full_name, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, full_name, phone, role`,
      [email, hashPassword(input.password), input.fullName.trim(), input.phone.trim()],
    );
    const user = result.rows[0];
    if (!user) throw new Error("No se pudo crear la cuenta.");
    await createSession(user.id);
    return user;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      throw new Error("Ya existe una cuenta con ese correo.");
    }
    throw error;
  }
}

export async function signOutServer(): Promise<void> {
  const token = getCookie(COOKIE_NAME);
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  deleteCookie(COOKIE_NAME, { path: "/" });
}

export async function updatePasswordServer(password: string): Promise<void> {
  const user = await requireUser();
  await query("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [
    hashPassword(password),
    user.id,
  ]);
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUserServer();
  if (!user) throw new Error("Inicia sesión para continuar.");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("No tienes permisos de administradora.");
  return user;
}
