-- Inventario, costos y pagos para la gestión interna de Vick Moda.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS cost_cents integer NOT NULL DEFAULT 0 CHECK (cost_cents >= 0);

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS unit_cost_cents integer NOT NULL DEFAULT 0 CHECK (unit_cost_cents >= 0);

-- Completa el costo de ventas antiguas al registrar el primer costo del producto.
CREATE OR REPLACE FUNCTION public.backfill_initial_product_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.cost_cents = 0 AND NEW.cost_cents > 0 THEN
    UPDATE public.order_items
       SET unit_cost_cents = NEW.cost_cents
     WHERE product_id = NEW.id AND unit_cost_cents = 0;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_backfill_initial_cost ON public.products;
CREATE TRIGGER products_backfill_initial_cost
  AFTER UPDATE OF cost_cents ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.backfill_initial_product_cost();

REVOKE ALL ON FUNCTION public.backfill_initial_product_cost() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_provider text NOT NULL DEFAULT 'culqi',
  ADD COLUMN IF NOT EXISTS provider_preference_id text,
  ADD COLUMN IF NOT EXISTS provider_payment_id text,
  ADD COLUMN IF NOT EXISTS stock_deducted_at timestamptz;

ALTER TABLE public.orders DROP COLUMN IF EXISTS stripe_session_id;

ALTER TABLE public.orders ALTER COLUMN payment_provider SET DEFAULT 'culqi';
UPDATE public.orders
   SET payment_provider = 'culqi'
 WHERE payment_status = 'pendiente' AND payment_provider <> 'culqi';

CREATE UNIQUE INDEX IF NOT EXISTS orders_provider_payment_id_key
  ON public.orders(provider_payment_id)
  WHERE provider_payment_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.confirm_paid_order(_order_id uuid, _payment_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _already_deducted timestamptz;
BEGIN
  SELECT stock_deducted_at
    INTO _already_deducted
    FROM public.orders
   WHERE id = _order_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;

  UPDATE public.orders
     SET payment_status = 'pagado',
         status = CASE WHEN status = 'pendiente' THEN 'confirmado' ELSE status END,
         provider_payment_id = COALESCE(_payment_id, provider_payment_id),
         stock_deducted_at = COALESCE(stock_deducted_at, now()),
         updated_at = now()
   WHERE id = _order_id;

  IF _already_deducted IS NULL THEN
    UPDATE public.products p
       SET stock = GREATEST(0, p.stock - sold.quantity),
           updated_at = now()
      FROM (
        SELECT product_id, SUM(quantity)::integer AS quantity
          FROM public.order_items
         WHERE order_id = _order_id AND product_id IS NOT NULL
         GROUP BY product_id
      ) sold
     WHERE p.id = sold.product_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_paid_order(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_paid_order(uuid, text) TO service_role;
