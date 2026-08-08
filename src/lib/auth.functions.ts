import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { User } from "@/lib/models";

type AuthResult = { user: User } | { error: string };

export const getAdminSetupStatus = createServerFn({ method: "GET" }).handler(async () => ({
  databaseConfigured: Boolean(process.env["DATABASE_URL"]),
  adminConfigured: Boolean(
    process.env["ADMIN_EMAIL"] && (process.env["ADMIN_PASSWORD"]?.length ?? 0) >= 10,
  ),
}));

export const getCurrentUser = createServerFn({ method: "GET" }).handler(async () => {
  const { getCurrentUserServer } = await import("@/lib/auth.server");
  return getCurrentUserServer();
});

export const signIn = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({ email: z.string().email().max(120), password: z.string().min(8).max(100) })
      .parse(input),
  )
  .handler(async ({ data }): Promise<AuthResult> => {
    try {
      const { signInServer } = await import("@/lib/auth.server");
      return { user: await signInServer(data.email, data.password) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "No se pudo iniciar sesión." };
    }
  });

export const signUp = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        email: z.string().email().max(120),
        password: z.string().min(8).max(72),
        fullName: z.string().trim().min(3).max(80),
        phone: z.string().trim().min(6).max(20),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<AuthResult> => {
    try {
      const { signUpServer } = await import("@/lib/auth.server");
      return { user: await signUpServer(data) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "No se pudo crear la cuenta." };
    }
  });

export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  const { signOutServer } = await import("@/lib/auth.server");
  await signOutServer();
  return { ok: true };
});

export const updatePassword = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ password: z.string().min(8).max(72) }).parse(input))
  .handler(async ({ data }) => {
    try {
      const { updatePasswordServer } = await import("@/lib/auth.server");
      await updatePasswordServer(data.password);
      return { ok: true } as const;
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "No se pudo cambiar la contraseña.",
      };
    }
  });
