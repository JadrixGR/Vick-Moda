import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updatePassword } from "@/lib/auth.functions";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/reset-password")({ ssr: false, component: ResetPassword });

function ResetPassword() {
  const { user, loading: checking } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("Las contraseñas no coinciden");
      return;
    }
    setSaving(true);
    const result = await updatePassword({ data: { password } });
    setSaving(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    toast.success("Contraseña actualizada");
    window.location.assign("/");
  };
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-2xl">Cambiar contraseña</h1>
        {!checking && !user ? (
          <p className="mt-5 text-sm">
            Debes{" "}
            <Link to="/auth" search={{ modo: "ingresar" }} className="underline">
              iniciar sesión
            </Link>{" "}
            para cambiarla.
          </p>
        ) : user ? (
          <form onSubmit={submit} className="mt-6 space-y-4 border border-border bg-card p-5">
            <div>
              <Label htmlFor="new-pass">Nueva contraseña</Label>
              <Input
                id="new-pass"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="new-pass2">Repite la contraseña</Label>
              <Input
                id="new-pass2"
                type="password"
                minLength={8}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              Guardar contraseña
            </Button>
          </form>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
