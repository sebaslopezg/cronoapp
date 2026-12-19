-- Seed initial configurable calendars and one sample church event with 3-level nested sub-events.

INSERT INTO calendars (name, slug, color, description, sort_order)
VALUES
  ('Unión', 'union', '#2563EB', 'Actividades y eventos a nivel de Unión', 1),
  ('Asociación', 'asociacion', '#7C3AED', 'Actividades y eventos a nivel de Asociación', 2),
  ('Distrito', 'distrito', '#059669', 'Actividades y eventos a nivel de Distrito', 3),
  ('Iglesia', 'iglesia', '#D97706', 'Actividades y programas de la Iglesia local', 4)
ON CONFLICT (slug) DO NOTHING;

-- Insert a sample event with 3 levels of recursive sub-events only if no events exist yet
DO $$
DECLARE
  v_church_calendar_id UUID;
  v_event_id UUID;
  v_worship_block_id UUID;
  v_music_segment_id UUID;
BEGIN
  IF EXISTS (SELECT 1 FROM events LIMIT 1) THEN
    RETURN;
  END IF;

  SELECT id INTO v_church_calendar_id FROM calendars WHERE slug = 'iglesia' LIMIT 1;
  IF v_church_calendar_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO events (
    calendar_id,
    title,
    description,
    location,
    assignees,
    is_all_day,
    start_at,
    end_at
  )
  VALUES (
    v_church_calendar_id,
    'Culto de Adoración',
    'Programa principal del sábado por la mañana con detalle minuto a minuto.',
    'Templo Principal',
    ARRAY['Pastor Carlos Méndez', 'Anciano Luis Ramírez'],
    FALSE,
    date_trunc('day', NOW()) + INTERVAL '9 hours',
    date_trunc('day', NOW()) + INTERVAL '12 hours'
  )
  RETURNING id INTO v_event_id;

  -- Level 1 sub-events
  INSERT INTO sub_events (event_id, parent_sub_event_id, title, scheduled_time, duration_minutes, assignees, comments, sort_order)
  VALUES
    (v_event_id, NULL, 'Escuela Sabática', '09:00', 60, ARRAY['Hna. Marta Gómez'], 'Recepción y repaso de la lección por clases.', 1);

  INSERT INTO sub_events (event_id, parent_sub_event_id, title, scheduled_time, duration_minutes, assignees, comments, sort_order)
  VALUES
    (v_event_id, NULL, 'Culto Divino', '10:30', 90, ARRAY['Anciano Luis Ramírez'], 'Bloque principal de adoración.', 2)
  RETURNING id INTO v_worship_block_id;

  -- Level 2 sub-events under Culto Divino
  INSERT INTO sub_events (event_id, parent_sub_event_id, title, scheduled_time, minute_offset, duration_minutes, assignees, comments, sort_order)
  VALUES
    (v_event_id, v_worship_block_id, 'Bienvenida y oración inicial', '10:30', 0, 10, ARRAY['Anciano Luis Ramírez'], 'Anuncios breves antes de la oración.', 1);

  INSERT INTO sub_events (event_id, parent_sub_event_id, title, scheduled_time, minute_offset, duration_minutes, assignees, comments, sort_order)
  VALUES
    (v_event_id, v_worship_block_id, 'Bloque de alabanza', '10:40', 10, 20, ARRAY['Ministerio de Música'], 'Coordinar micrófonos 5 minutos antes.', 2)
  RETURNING id INTO v_music_segment_id;

  INSERT INTO sub_events (event_id, parent_sub_event_id, title, scheduled_time, minute_offset, duration_minutes, assignees, comments, sort_order)
  VALUES
    (v_event_id, v_worship_block_id, 'Sermón central', '11:00', 30, 45, ARRAY['Pastor Carlos Méndez'], 'Proyección de versículos lista en cabina.', 3);

  -- Level 3 sub-events under Bloque de alabanza
  INSERT INTO sub_events (event_id, parent_sub_event_id, title, scheduled_time, minute_offset, duration_minutes, assignees, comments, sort_order)
  VALUES
    (v_event_id, v_music_segment_id, 'Himno congregacional #102', '10:40', 0, 8, ARRAY['Hna. Sofía Torres'], 'Pianista y coro en plataforma.', 1),
    (v_event_id, v_music_segment_id, 'Alabanza especial', '10:48', 8, 12, ARRAY['Cuarteto Juvenil'], 'Pista de audio entregada a sonido.', 2);
END $$;
