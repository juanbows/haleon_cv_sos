-- Generado por web/scripts/generar-semilla.ts a partir de web/src/domain. No editar a mano.
-- Droguerías de DEMOSTRACIÓN (nombres y ubicaciones ficticios). Solo para la base local:
-- `supabase db reset` lo carga; `supabase db push` no lo envía al proyecto remoto.

insert into core.pdv (programa_id, codigo, nombre, ciudad, barrio)
select p.id, v.codigo, v.nombre, v.ciudad, v.barrio
from core.programa p,
(values
  ('san-rafael', 'Droguería San Rafael', 'Bogotá', 'Chapinero'),
  ('la-colina', 'Droguería La Colina', 'Medellín', 'Laureles'),
  ('el-prado', 'Droguería El Prado', 'Barranquilla', 'El Prado'),
  ('central', 'Droguería Central', 'Cali', 'Granada'),
  ('bocagrande', 'Droguería Bocagrande', 'Cartagena', 'Bocagrande'),
  ('cabecera', 'Droguería Cabecera', 'Bucaramanga', 'Cabecera'),
  ('los-alamos', 'Droguería Los Álamos', 'Pereira', 'Álamos'),
  ('santa-fe', 'Droguería Santa Fe', 'Bogotá', 'Suba'),
  ('rodadero', 'Droguería El Rodadero', 'Santa Marta', 'El Rodadero'),
  ('la-floresta', 'Droguería La Floresta', 'Medellín', 'La Floresta'),
  ('ciudad-jardin', 'Droguería Ciudad Jardín', 'Cali', 'Ciudad Jardín')
) as v (codigo, nombre, ciudad, barrio)
where p.nombre = 'Plan Victoria';

insert into core.pdv_ficha (pdv_id, vigente_desde, categoria, region, variante_cubo, mueble)
select pdv.id, '2026-07-01', v.categoria::plan.categoria, v.region::plan.region,
       v.cubo::plan.variante_cubo, v.mueble::plan.mueble
from core.pdv pdv
join (values
  ('san-rafael', 'diamante', 'resto', 'cubo-advitabs', 'gondola'),
  ('la-colina', 'oro', 'resto', 'sin-cubo', 'gondola'),
  ('el-prado', 'diamante', 'costa', 'sin-cubo', 'gondola'),
  ('central', 'plata', 'resto', 'cubo-gripa-max', 'gondola'),
  ('bocagrande', 'oro', 'costa', 'cubo-gripa-max', 'gondola'),
  ('cabecera', 'oro', 'resto', 'sin-cubo', 'gondola'),
  ('los-alamos', 'bronce', 'resto', 'sin-cubo', 'gondola'),
  ('santa-fe', 'diamante', 'resto', 'sin-cubo', 'gondola'),
  ('rodadero', 'diamante', 'costa', 'cubo-gripa-max', 'gondola'),
  ('la-floresta', 'plata', 'resto', 'sin-cubo', 'gondola'),
  ('ciudad-jardin', 'plata', 'resto', 'cubo-advitabs', 'gondola')
) as v (codigo, categoria, region, cubo, mueble) on v.codigo = pdv.codigo;
