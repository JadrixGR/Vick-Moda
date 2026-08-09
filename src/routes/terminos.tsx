import { createFileRoute } from "@tanstack/react-router";
import { Footer, Header } from "@/components/store/Layout";

export const Route = createFileRoute("/terminos")({
  head: () => ({
    meta: [
      { title: "Términos y condiciones | Vick Moda" },
      {
        name: "description",
        content:
          "Condiciones de compra, pagos, delivery en Tarapoto, cambios y devoluciones de Vick Moda.",
      },
      { property: "og:title", content: "Términos y condiciones | Vick Moda" },
      {
        property: "og:description",
        content: "Condiciones de compra y delivery de la tienda Vick Moda.",
      },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-3xl text-foreground">Términos y condiciones</h1>
        <p>
          Estos términos regulan el uso de la tienda en línea Vick Moda y la compra de productos a
          través de este sitio. Al realizar un pedido aceptas estas condiciones.
        </p>
        <section>
          <h2 className="text-xl text-foreground">1. Productos y precios</h2>
          <p>
            Los precios se muestran en soles (PEN) e incluyen impuestos. Las imágenes son
            referenciales y pueden variar ligeramente en color según tu pantalla. Los precios y el
            stock pueden cambiar sin previo aviso; el precio válido es el mostrado al momento de
            pagar.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">2. Pagos</h2>
          <p>
            Los pagos se realizan por Yape. El cliente registra el número de operación y puede
            enviar la captura por WhatsApp. Un pedido se confirma únicamente después de que la
            administradora comprueba el abono en la aplicación Yape de la tienda.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">3. Delivery</h2>
          <p>
            Realizamos entregas dentro de Tarapoto y zonas cercanas (Morales y La Banda de
            Shilcayo). El costo del delivery se calcula según la zona o la distancia desde nuestra
            tienda hasta el punto que marques en el mapa. Si tu ubicación queda fuera del área de
            reparto te contactaremos para coordinar una alternativa.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">4. Cambios y devoluciones</h2>
          <p>
            Aceptamos cambios dentro de los 7 días calendario posteriores a la entrega, siempre que
            la prenda esté sin uso, con etiquetas y en su empaque original. Por higiene, la ropa
            interior y los accesorios de uso personal no admiten cambio.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">5. Cuentas de usuario</h2>
          <p>
            Eres responsable de mantener la confidencialidad de tu contraseña y de la actividad
            realizada desde tu cuenta. Puedes solicitar la eliminación de tu cuenta escribiéndonos
            por WhatsApp.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">6. Contacto</h2>
          <p>Vick Moda · Tarapoto, San Martín, Perú · Atención por WhatsApp.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
