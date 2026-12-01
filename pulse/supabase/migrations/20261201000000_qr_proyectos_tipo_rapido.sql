-- «QR rápido» guardado en Proyectos: la misma tabla `qr_proyectos` guarda también QR sueltos. Se reconocen por
-- `datos->>'format' = 'qr-quick-project'` (el proyecto de placas no tiene la clave `format`), así que NO cambia la
-- tabla: solo `qr_proyectos_resumen()` gana la columna `tipo` ('rapido' | 'placas') y un QR rápido cuenta como 1 pieza.
-- Hasta aplicar esto la app sigue funcionando: un QR rápido guardado aparece en la lista como proyecto de 0 piezas.
-- Aplicar ANTES de desplegar el código que lee `tipo`. NO aplicada aún (no hay Supabase local en este entorno).
-- ROLLBACK (vuelve a la función de 20261128000000_qr_proyectos_biblioteca.sql):
--   DROP FUNCTION IF EXISTS public.qr_proyectos_resumen();
--   y volver a ejecutar el CREATE OR REPLACE FUNCTION public.qr_proyectos_resumen() de esa migración
--   (más su REVOKE/GRANT).

-- Cambia RETURNS TABLE: CREATE OR REPLACE no puede, hay que borrar primero.
DROP FUNCTION IF EXISTS public.qr_proyectos_resumen();

CREATE FUNCTION public.qr_proyectos_resumen()
RETURNS TABLE (id uuid, nombre text, piezas integer, tipo text, owner_id uuid, es_mio boolean, updated_at timestamptz)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT p.id,
         p.nombre,
         CASE WHEN p.datos ->> 'format' = 'qr-quick-project' THEN 1
              ELSE COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof(p.datos -> 'order') = 'array' THEN p.datos -> 'order' END), 0)
         END::integer,
         CASE WHEN p.datos ->> 'format' = 'qr-quick-project' THEN 'rapido' ELSE 'placas' END,
         p.owner_id,
         p.owner_id = (SELECT auth.uid()),
         p.updated_at
  FROM public.qr_proyectos p
  ORDER BY p.updated_at DESC;
$$;

REVOKE ALL ON FUNCTION public.qr_proyectos_resumen() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_proyectos_resumen() TO authenticated;
