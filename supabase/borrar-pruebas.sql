-- =====================================================================
--  Borra TODAS las fotos y notas de prueba antes de la fiesta.
--  Supabase > SQL Editor > pega esto > Run
-- =====================================================================

-- Fotos de prueba (filas)
delete from public.photos where path like 'demo/%' or path like '_prueba/%';

-- Los ARCHIVOS no se pueden borrar con SQL: ve a Storage > fotos,
-- selecciona la carpeta "demo" y bórrala.

-- Notas de prueba
delete from public.notes where name = 'Prueba Claude' or id in (
  'a07042ad-d552-407f-b0ed-2f48b5ae3896',
  '74bc8cd1-cd3a-4275-a4a4-21eb77a0b9bd',
  '35aeed91-f2e8-4d5a-8284-a65d00664c52',
  'fa7f770e-11e4-4b27-a68d-2c6e47ec13e3',
  '1998c7c1-eca3-4a92-890f-e7bea3595e5a',
  'd3e3f247-9b47-470d-aee0-c49cfab5c111',
  'ea4ca50e-9d44-44d5-be23-f12a7b45e1f3',
  '424a37f1-867e-4246-87fb-e5dca4ba3900'
);
