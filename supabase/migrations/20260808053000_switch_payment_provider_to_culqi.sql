-- Permite actualizar instalaciones que ya ejecutaron la migración de inventario anterior.
ALTER TABLE public.orders ALTER COLUMN payment_provider SET DEFAULT 'culqi';

UPDATE public.orders
   SET payment_provider = 'culqi'
 WHERE payment_status = 'pendiente' AND payment_provider <> 'culqi';
