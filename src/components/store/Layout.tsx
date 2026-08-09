import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, Truck, Search, User, LogOut, Package } from "lucide-react";
import { getCategories } from "@/lib/storefront.functions";
import { getYapeConfig } from "@/lib/checkout.functions";
import { signOut as signOutAccount } from "@/lib/auth.functions";
import { useQueryClient } from "@tanstack/react-query";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/hooks/useAuth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const LOGO_URL = "/favicon.png";

export function Header() {
  const { count } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => getCategories(),
  });

  const signOut = async () => {
    await signOutAccount();
    await queryClient.invalidateQueries({ queryKey: ["current-user"] });
    void navigate({ to: "/", replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="bg-primary px-4 py-1.5 text-center text-xs font-medium text-primary-foreground">
        <Truck className="mr-1 inline h-3.5 w-3.5" /> Delivery propio en Tarapoto · Envío gratis en
        compras desde S/ 150
      </div>
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <img
            src={LOGO_URL}
            alt="Logo de Vick Moda"
            className="h-12 w-12 object-contain"
            width={48}
            height={48}
          />
          <span className="hidden font-display text-2xl font-bold tracking-tight sm:inline">
            <span className="text-primary">Vick</span>
            <span className="text-foreground">Moda</span>
          </span>
        </Link>
        <Link
          to="/catalogo"
          className="ml-auto hidden items-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-muted-foreground sm:flex md:w-72"
        >
          <Search className="h-4 w-4" /> Buscar productos
        </Link>

        <div className="ml-auto flex items-center gap-4 sm:ml-0">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1.5 text-sm font-medium">
                <User className="h-6 w-6" />
                <span className="hidden max-w-28 truncate md:inline">{user.email}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="max-w-56 truncate">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/mis-pedidos">
                    <Package className="mr-2 h-4 w-4" /> Mis pedidos
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}>
                  <LogOut className="mr-2 h-4 w-4" /> Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2 text-sm font-medium">
              <Link to="/auth" search={{ modo: "ingresar" }} className="hover:text-primary">
                <User className="mr-1 inline h-5 w-5" />
                Iniciar sesión
              </Link>
              <span className="hidden text-muted-foreground sm:inline">/</span>
              <Link
                to="/auth"
                search={{ modo: "registro" }}
                className="hidden text-primary hover:underline sm:inline"
              >
                Registrarse
              </Link>
            </div>
          )}

          <Link to="/carrito" className="relative flex items-center gap-2 text-sm font-medium">
            <ShoppingBag className="h-6 w-6" />
            {count > 0 ? (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-sale px-1 text-xs font-bold text-sale-foreground">
                {count}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
      <nav className="border-t border-border">
        <div className="mx-auto flex max-w-7xl gap-6 overflow-x-auto px-4 py-2.5 text-sm font-medium">
          <Link to="/catalogo" className="whitespace-nowrap hover:text-primary">
            Todo
          </Link>
          {categories?.map((c) => (
            <Link
              key={c.slug}
              to="/catalogo"
              search={{ categoria: c.slug }}
              className="whitespace-nowrap hover:text-primary"
            >
              {c.name}
            </Link>
          ))}
          <Link to="/catalogo" search={{ oferta: true }} className="whitespace-nowrap text-sale">
            Ofertas
          </Link>
        </div>
      </nav>
    </header>
  );
}

export function Footer() {
  const { data: yape } = useQuery({
    queryKey: ["yape-config"],
    queryFn: () => getYapeConfig(),
  });

  return (
    <footer className="mt-16 border-t border-border bg-secondary">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-4">
        <div>
          <img
            src={LOGO_URL}
            alt="Vick Moda"
            className="h-16 w-16 object-contain"
            width={64}
            height={64}
          />
          <p className="mt-2 text-sm text-muted-foreground">
            Ropa para toda la familia con delivery propio en Tarapoto, San Martín.
          </p>
        </div>
        <div className="text-sm">
          <h3 className="mb-2 text-base font-semibold">Ayuda</h3>
          <p className="text-muted-foreground">Cambios y devoluciones en 7 días</p>
          <p className="text-muted-foreground">Pagos por Yape con validación manual</p>
        </div>
        <div className="text-sm">
          <h3 className="mb-2 text-base font-semibold">Legal</h3>
          <Link to="/terminos" className="block text-muted-foreground hover:underline">
            Términos y condiciones
          </Link>
          <Link to="/privacidad" className="block text-muted-foreground hover:underline">
            Política de privacidad
          </Link>
          <Link to="/admin" className="block text-muted-foreground hover:underline">
            Acceso administrador
          </Link>
        </div>
        <div className="text-sm">
          <h3 className="mb-2 text-base font-semibold">Contacto</h3>
          <p className="text-muted-foreground">
            {yape?.configured
              ? `WhatsApp: +51 ${yape.displayPhone}`
              : "WhatsApp disponible al pagar"}
          </p>
          <p className="text-muted-foreground">Tarapoto, San Martín, Perú</p>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Vick Moda. Todos los derechos reservados.
      </div>
    </footer>
  );
}
