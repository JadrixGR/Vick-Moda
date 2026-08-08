import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentUser, signIn, signUp } from "@/lib/auth.functions";

const searchSchema = z.object({
  redirect: z.string().optional(),
  modo: z.enum(["ingresar", "registro"]).optional(),
});

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Ingresar o crear cuenta | Vick Moda" },
      { name: "description", content: "Accede a tu cuenta para seguir tus pedidos." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = useSearch({ from: "/auth" });
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(search.modo ?? "ingresar");

  const goAfterLogin = async () => {
    await queryClient.invalidateQueries({ queryKey: ["current-user"] });
    const target = search.redirect?.startsWith("/") ? search.redirect : "/";
    window.location.assign(target);
  };

  useEffect(() => {
    void getCurrentUser().then((user) => {
      if (user) void goAfterLogin();
    });
    // Only check once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto w-full max-w-md px-4 py-10">
        <img src="/favicon.png" alt="Vick Moda" className="mx-auto h-24 w-24 object-contain" />
        <h1 className="mt-4 text-center text-2xl">Tu cuenta Vick Moda</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          La cuenta se guarda de forma segura en el servidor de la tienda.
        </p>
        <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)} className="mt-6">
          <TabsList className="w-full">
            <TabsTrigger value="ingresar" className="flex-1">
              Iniciar sesión
            </TabsTrigger>
            <TabsTrigger value="registro" className="flex-1">
              Registrarse
            </TabsTrigger>
          </TabsList>
          <TabsContent value="ingresar">
            <SignIn onSuccess={goAfterLogin} />
          </TabsContent>
          <TabsContent value="registro">
            <SignUp onSuccess={goAfterLogin} />
          </TabsContent>
        </Tabs>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Si olvidaste tu contraseña, contacta a Vick Moda para restablecerla desde administración.
        </p>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Al continuar aceptas nuestros{" "}
          <Link to="/terminos" className="underline">
            Términos
          </Link>{" "}
          y la{" "}
          <Link to="/privacidad" className="underline">
            Política de privacidad
          </Link>
          .
        </p>
      </main>
      <Footer />
    </div>
  );
}

function SignIn({ onSuccess }: { onSuccess: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    const result = await signIn({ data: { email: email.trim(), password } });
    setLoading(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    toast.success("Sesión iniciada");
    await onSuccess();
  };
  return (
    <form onSubmit={submit} className="mt-4 space-y-4 border border-border bg-card p-5">
      <div>
        <Label htmlFor="in-email">Correo electrónico</Label>
        <Input
          id="in-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="in-pass">Contraseña</Label>
        <Input
          id="in-pass"
          type="password"
          minLength={8}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Iniciar sesión
      </Button>
    </form>
  );
}

function SignUp({ onSuccess }: { onSuccess: () => Promise<void> }) {
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    const result = await signUp({ data: form });
    setLoading(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    toast.success("Cuenta creada");
    await onSuccess();
  };
  return (
    <form onSubmit={submit} className="mt-4 space-y-4 border border-border bg-card p-5">
      <div>
        <Label htmlFor="up-name">Nombre completo</Label>
        <Input
          id="up-name"
          required
          minLength={3}
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="up-phone">Celular</Label>
        <Input
          id="up-phone"
          required
          minLength={6}
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="up-email">Correo electrónico</Label>
        <Input
          id="up-email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="up-pass">Contraseña</Label>
        <Input
          id="up-pass"
          type="password"
          minLength={8}
          required
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Crear mi cuenta
      </Button>
    </form>
  );
}
