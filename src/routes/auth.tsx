import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import logoAsset from "@/assets/vick-moda-logo.png.asset.json";

const searchSchema = z.object({
  redirect: z.string().optional(),
  modo: z.enum(["ingresar", "registro", "recuperar"]).optional(),
});

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Ingresar o crear cuenta | Vick Moda" },
      {
        name: "description",
        content:
          "Inicia sesión, crea tu cuenta de Vick Moda o recupera tu contraseña por correo electrónico.",
      },
      { property: "og:title", content: "Ingresar o crear cuenta | Vick Moda" },
      {
        property: "og:description",
        content: "Accede a tu cuenta para comprar más rápido y seguir tus pedidos.",
      },
    ],
  }),
  component: AuthPage,
});

const signUpSchema = z.object({
  fullName: z.string().trim().min(3, "Escribe tu nombre completo").max(80),
  phone: z.string().trim().min(6, "Teléfono inválido").max(20),
  email: z.string().trim().email("Correo inválido").max(120),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(72),
});

function AuthPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/auth" });
  const [tab, setTab] = useState(search.modo ?? "ingresar");

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) void navigate({ to: search.redirect ?? "/", replace: true });
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: search.redirect ?? "/", replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate, search.redirect]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto w-full max-w-md px-4 py-10">
        <img src={logoAsset.url} alt="Vick Moda" className="mx-auto h-24 w-24 object-contain" />
        <h1 className="mt-4 text-center text-2xl">Tu cuenta Vick Moda</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Compra más rápido y haz seguimiento de tus pedidos.
        </p>

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mt-6">
          <TabsList className="w-full">
            <TabsTrigger value="ingresar" className="flex-1">
              Iniciar sesión
            </TabsTrigger>
            <TabsTrigger value="registro" className="flex-1">
              Registrarse
            </TabsTrigger>
          </TabsList>
          <TabsContent value="ingresar">
            <SignIn onForgot={() => setTab("recuperar")} />
          </TabsContent>
          <TabsContent value="registro">
            <SignUp />
          </TabsContent>
          <TabsContent value="recuperar">
            <Recover onBack={() => setTab("ingresar")} />
          </TabsContent>
        </Tabs>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Al continuar aceptas nuestros{" "}
          <Link to="/terminos" className="underline">
            Términos y condiciones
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

function SignIn({ onForgot }: { onForgot: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      toast.error(
        error.message === "Invalid login credentials"
          ? "Correo o contraseña incorrectos"
          : error.message,
      );
      return;
    }
    toast.success("¡Bienvenida de vuelta!");
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-4 border border-border bg-card p-5">
      <div>
        <Label htmlFor="in-email">Correo electrónico</Label>
        <Input
          id="in-email"
          type="email"
          autoComplete="email"
          required
          maxLength={120}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="in-pass">Contraseña</Label>
        <Input
          id="in-pass"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Iniciar sesión
      </Button>
      <button
        type="button"
        onClick={onForgot}
        className="w-full text-center text-sm text-primary underline"
      >
        Olvidé mi contraseña
      </button>
    </form>
  );
}

function SignUp() {
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signUpSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Revisa tus datos");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { full_name: parsed.data.fullName, phone: parsed.data.phone },
      },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data.session) {
      setSent(true);
      toast.success("Te enviamos un correo para confirmar tu cuenta");
    }
  };

  if (sent) {
    return (
      <div className="mt-4 space-y-2 border border-border bg-card p-5 text-sm">
        <h2 className="text-lg">Revisa tu correo</h2>
        <p className="text-muted-foreground">
          Enviamos un enlace de confirmación a <strong>{form.email}</strong>. Ábrelo para activar tu
          cuenta. Si no lo ves, revisa la carpeta de spam o promociones.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4 border border-border bg-card p-5">
      <div>
        <Label htmlFor="up-name">Nombre completo</Label>
        <Input
          id="up-name"
          required
          maxLength={80}
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="up-phone">Celular</Label>
        <Input
          id="up-phone"
          required
          maxLength={20}
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="up-email">Correo electrónico</Label>
        <Input
          id="up-email"
          type="email"
          autoComplete="email"
          required
          maxLength={120}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="up-pass">Contraseña</Label>
        <Input
          id="up-pass"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <p className="mt-1 text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Crear mi cuenta
      </Button>
    </form>
  );
}

function Recover({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div className="mt-4 space-y-3 border border-border bg-card p-5 text-sm">
        <h2 className="text-lg">Correo enviado</h2>
        <p className="text-muted-foreground">
          Si <strong>{email}</strong> tiene una cuenta, le enviamos un enlace para crear una
          contraseña nueva. Ábrelo desde tu Gmail y define tu nueva contraseña.
        </p>
        <Button variant="outline" className="w-full" onClick={onBack}>
          Volver a iniciar sesión
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4 border border-border bg-card p-5">
      <h2 className="text-lg">Recuperar contraseña</h2>
      <p className="text-sm text-muted-foreground">
        Escribe tu correo y te enviaremos un enlace seguro para restablecer tu contraseña.
      </p>
      <div>
        <Label htmlFor="rec-email">Correo electrónico</Label>
        <Input
          id="rec-email"
          type="email"
          required
          maxLength={120}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Enviar enlace
      </Button>
      <button type="button" onClick={onBack} className="w-full text-center text-sm underline">
        Volver
      </button>
    </form>
  );
}
