-- The FRD caps privileged sessions at eight hours. Retain all shorter settings.
UPDATE platform_settings
SET value=jsonb_set(value,'{staffSessionHours}','8'::jsonb),
    version=version+1, updated_at=now()
WHERE key='security' AND (value->>'staffSessionHours')::numeric>8;
