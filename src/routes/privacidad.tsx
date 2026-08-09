import { createFileRoute } from "@tanstack/react-router";
import { Footer, Header } from "@/components/store/Layout";

export const Route = createFileRoute("/privacidad")({
  head: () => ({
    meta: [
      { title: "Política de privacidad | Vick Moda" },
      {
        name: "description",
        content:
          "Cómo Vick Moda recopila, usa y protege tus datos personales y tu ubicación de entrega.",
      },
      { property: "og:title", content: "Política de privacidad | Vick Moda" },
      {
        property: "og:description",
        content: "Tratamiento de datos personales y ubicación de entrega en Vick Moda.",
      },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-3xl text-foreground">Política de privacidad</h1>
        <p>
          En Vick Moda protegemos tus datos personales conforme a la Ley N.° 29733 de Protección de
          Datos Personales del Perú.
        </p>
        <section>
          <h2 className="text-xl text-foreground">Datos que recopilamos</h2>
          <p>
            Nombre, teléfono, correo electrónico, dirección de entrega, referencias y las
            coordenadas del punto que marcas en el mapa. También guardamos el historial de tus
            pedidos.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">Para qué los usamos</h2>
          <p>
            Únicamente para procesar tu pedido, calcular el costo del delivery, entregar tu compra y
            comunicarnos contigo sobre el estado del envío.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">Pagos</h2>
          <p>
            Para validar el Yape guardamos el número de operación asociado al pedido. La captura se
            envía voluntariamente por WhatsApp y no se almacena en esta página.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">Terceros</h2>
          <p>
            Usamos OpenStreetMap para mostrar el mapa de entrega y WhatsApp únicamente si decides
            enviar la constancia del Yape. No vendemos ni cedemos tus datos con fines publicitarios.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-foreground">Tus derechos</h2>
          <p>
            Puedes acceder, rectificar o solicitar la eliminación de tus datos escribiéndonos por el
            WhatsApp que aparece al finalizar el pedido.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
