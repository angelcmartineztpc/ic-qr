-- Biblioteca de proyectos de QR Producción: listar sin descargar los `datos` completos (hasta 25 MB por fila) y renombrar.
-- Por qué: la pantalla «Proyectos» necesita nombre, nº de piezas y fecha de cada proyecto; seleccionar `datos` traería
-- todos los registros de todos los proyectos. Ambas funciones son SECURITY INVOKER: el RLS de `qr_proyectos` decide qué
-- filas ve y cuáles puede cambiar quien llama (propietario, o rol Admin / «QR Producción»).
-- Aplicar ANTES de desplegar el código que las llama.
-- ROLLBACK:
--   DROP FUNCTION IF EXISTS public.qr_proyectos_resumen();
--   DROP FUNCTION IF EXISTS public.qr_proyecto_renombrar(uuid, text);

CREATE OR REPLACE FUNCTION public.qr_proyectos_resumen()
RETURNS TABLE (id uuid, nombre text, piezas integer, owner_id uuid, es_mio boolean, updated_at timestamptz)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT p.id,
         p.nombre,
         COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof(p.datos -> 'order') = 'array' THEN p.datos -> 'order' END), 0)::integer,
         p.owner_id,
         p.owner_id = (SELECT auth.uid()),
         p.updated_at
  FROM public.qr_proyectos p
  ORDER BY p.updated_at DESC;
$$;

-- Cambia el nombre en la columna y dentro de `datos` (de ahí lo lee la app al abrir). El trigger sube `revision`.
CREATE OR REPLACE FUNCTION public.qr_proyecto_renombrar(p_id uuid, p_nombre text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nombre text := btrim(p_nombre);
BEGIN
  IF v_nombre = '' OR char_length(v_nombre) > 200 THEN
    RAISE EXCEPTION 'El nombre debe tener entre 1 y 200 caracteres' USING ERRCODE = '22023';
  END IF;
  UPDATE public.qr_proyectos
     SET nombre = v_nombre, datos = jsonb_set(datos, '{name}', to_jsonb(v_nombre))
   WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proyecto no encontrado o sin permiso' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.qr_proyectos_resumen() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_proyecto_renombrar(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_proyectos_resumen() TO authenticated;
GRANT EXECUTE ON FUNCTION public.qr_proyecto_renombrar(uuid, text) TO authenticated;
