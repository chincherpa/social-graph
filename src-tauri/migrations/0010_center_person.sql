-- Hauptperson-Markierung: genau eine Person kann is_center = 1 haben,
-- durchgesetzt per App-Logik (siehe set_center_person), nicht per DB-Constraint.
ALTER TABLE people ADD COLUMN is_center INTEGER NOT NULL DEFAULT 0;
