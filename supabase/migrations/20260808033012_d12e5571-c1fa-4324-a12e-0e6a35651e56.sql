-- Store settings: shipping modes
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS shipping_mode text NOT NULL DEFAULT 'zona',
  ADD COLUMN IF NOT EXISTS store_lat double precision NOT NULL DEFAULT -6.4869,
  ADD COLUMN IF NOT EXISTS store_lng double precision NOT NULL DEFAULT -76.3653,
  ADD COLUMN IF NOT EXISTS per_km_cents integer NOT NULL DEFAULT 150,
  ADD COLUMN IF NOT EXISTS min_shipping_cents integer NOT NULL DEFAULT 400,
  ADD COLUMN IF NOT EXISTS max_km numeric NOT NULL DEFAULT 15;

ALTER TABLE public.store_settings
  DROP CONSTRAINT IF EXISTS store_settings_shipping_mode_check;
ALTER TABLE public.store_settings
  ADD CONSTRAINT store_settings_shipping_mode_check CHECK (shipping_mode IN ('fijo','zona','km'));

UPDATE public.store_settings SET delivery_area = 'Tarapoto, San Martín';

-- Delivery zones
CREATE TABLE IF NOT EXISTS public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  price_cents integer NOT NULL DEFAULT 500,
  center_lat double precision NOT NULL,
  center_lng double precision NOT NULL,
  radius_km numeric NOT NULL DEFAULT 3,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.delivery_zones TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_zones TO authenticated;
GRANT ALL ON public.delivery_zones TO service_role;

ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Zonas visibles para todos" ON public.delivery_zones
  FOR SELECT USING (true);
CREATE POLICY "Admins gestionan zonas" ON public.delivery_zones
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_delivery_zones_updated_at
  BEFORE UPDATE ON public.delivery_zones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.delivery_zones (name, price_cents, center_lat, center_lng, radius_km, sort_order) VALUES
  ('Tarapoto Centro', 500, -6.4869, -76.3653, 2.5, 1),
  ('Morales', 700, -6.4772, -76.3822, 2.5, 2),
  ('La Banda de Shilcayo', 700, -6.4931, -76.3452, 3, 3),
  ('Zona periférica', 1200, -6.4869, -76.3653, 12, 4);

-- Orders: zone + distance + optional account
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_zone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS distance_km numeric,
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE POLICY "Clientes ven sus pedidos" ON public.orders
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Customer profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Perfil propio visible" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "Perfil propio editable" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Perfil propio creable" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();