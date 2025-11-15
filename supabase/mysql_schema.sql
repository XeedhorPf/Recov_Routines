
-- Crear base de datos
CREATE DATABASE IF NOT EXISTS recov_routines
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE recov_routines;

-- ------------------------------------------------------------
-- Tabla: usuarios (reemplaza auth.users)
-- ------------------------------------------------------------
CREATE TABLE usuarios (
  id_usuario INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(100) NOT NULL,
  correo VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  plan ENUM('free','premium') DEFAULT 'free',
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: perfiles (profiles)
-- Un perfil por usuario
-- ------------------------------------------------------------
CREATE TABLE perfiles (
  id_perfil INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL UNIQUE,
  nombre VARCHAR(100) DEFAULT '',
  apellido VARCHAR(100) DEFAULT '',
  sexo ENUM('male','female','otro') DEFAULT 'male',
  edad INT,
  peso_kg DECIMAL(6,2),
  altura_cm DECIMAL(6,2),
  zona_lesion VARCHAR(100) DEFAULT 'general',
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_perfiles_usuarios FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: metricas_usuario (user_metrics)
-- Historial de cálculos IMC/TMB
-- ------------------------------------------------------------
CREATE TABLE metricas_usuario (
  id_metrica INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  peso_kg DECIMAL(6,2) NOT NULL,
  altura_cm DECIMAL(6,2) NOT NULL,
  sexo ENUM('male','female') NOT NULL,
  edad INT NOT NULL,
  imc DECIMAL(5,2) AS (peso_kg / POWER((altura_cm / 100), 2)) STORED,
  tmb INT,
  calorias_diarias INT,
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_metricas_usuario_usuario (usuario_id),
  CONSTRAINT fk_metricas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: rutinas_recuperacion (recovery_routines)
-- Rutinas predefinidas de rehabilitación
-- ------------------------------------------------------------
CREATE TABLE rutinas_recuperacion (
  id_rutina INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(200) NOT NULL,
  descripcion TEXT,
  zona_lesion VARCHAR(100) NOT NULL,
  nivel_dificultad ENUM('beginner','intermediate','advanced') DEFAULT 'beginner',
  numero_dia INT DEFAULT 1,
  ejercicios JSON NOT NULL,
  duracion_minutos INT,
  notas_seguridad TEXT,
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rutinas_zona (zona_lesion),
  INDEX idx_rutinas_dia (numero_dia)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: progreso_rutina_usuario (user_routine_progress)
-- Registro de rutinas completadas por día
-- ------------------------------------------------------------
CREATE TABLE progreso_rutina_usuario (
  id_progreso INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  rutina_id INT UNSIGNED NOT NULL,
  fecha_completada DATE NOT NULL,
  completado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  notas TEXT,
  UNIQUE KEY uniq_progreso (usuario_id, rutina_id, fecha_completada),
  INDEX idx_progreso_usuario (usuario_id),
  INDEX idx_progreso_rutina (rutina_id),
  CONSTRAINT fk_progreso_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_progreso_rutina FOREIGN KEY (rutina_id) REFERENCES rutinas_recuperacion(id_rutina) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: hidratacion_diaria (water_intake)
-- Seguimiento de vasos consumidos por día
-- ------------------------------------------------------------
CREATE TABLE hidratacion_diaria (
  id_hidratacion INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  fecha DATE NOT NULL,
  vasos_consumidos INT DEFAULT 0,
  meta_vasos INT DEFAULT 8,
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_hidratacion (usuario_id, fecha),
  INDEX idx_hidratacion_usuario (usuario_id),
  CONSTRAINT fk_hidratacion_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: diario_sintomas (symptom diary)
-- Registro diario de dolor, rigidez, fatiga y notas subjetivas
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS diario_sintomas (
  id_sintoma INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  fecha DATE NOT NULL,
  dolor TINYINT UNSIGNED NOT NULL CHECK (dolor BETWEEN 0 AND 10),
  rigidez TINYINT UNSIGNED DEFAULT 0 CHECK (rigidez BETWEEN 0 AND 10),
  fatiga TINYINT UNSIGNED DEFAULT 0 CHECK (fatiga BETWEEN 0 AND 10),
  notas TEXT,
  intensidad_sugerida ENUM('ligera','normal','evitar') DEFAULT 'normal',
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_sintomas (usuario_id, fecha),
  INDEX idx_sintomas_usuario (usuario_id),
  CONSTRAINT fk_sintomas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: programa_adaptativo_usuario
-- Estado del programa progresivo premium por usuario
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS programa_adaptativo_usuario (
  id_programa INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  zona_lesion VARCHAR(100) NOT NULL,
  semanas_total INT NOT NULL DEFAULT 8,
  semana_actual INT NOT NULL DEFAULT 1,
  nivel_dificultad INT NOT NULL DEFAULT 1, -- multiplicador de sets/reps
  fecha_inicio DATE NOT NULL,
  fecha_ultima_actualizacion DATE NOT NULL,
  completado TINYINT(1) NOT NULL DEFAULT 0,
  dias_consecutivos_exito INT NOT NULL DEFAULT 0,
  UNIQUE KEY uniq_programa_usuario (usuario_id, zona_lesion),
  INDEX idx_programa_usuario (usuario_id),
  CONSTRAINT fk_programa_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ------------------------------------------------------------
-- Datos iniciales de ejemplo para rutinas (similar a migración Supabase)
-- ------------------------------------------------------------
INSERT INTO rutinas_recuperacion (nombre, descripcion, zona_lesion, nivel_dificultad, numero_dia, ejercicios, duracion_minutos, notas_seguridad)
VALUES
  (
    'Estabilización Inicial - Rodilla (Día 1-3)',
    'Ejercicios de activación suave sin impacto',
    'rodilla',
    'beginner',
    1,
    JSON_ARRAY(
      JSON_OBJECT('name','Activación de Cuádriceps','sets',2,'reps',15,'description','Sentado, contraer el muslo sin mover la rodilla'),
      JSON_OBJECT('name','Elevación de Talón','sets',2,'reps',12,'description','De pie, levanta el talón lentamente'),
      JSON_OBJECT('name','Caminata Lenta','sets',1,'reps','5 min','description','Caminar en línea recta a ritmo muy lento')
    ),
    15,
    'Detén si sientes dolor agudo. El objetivo es activación, no fatiga.'
  ),
  (
    'Estabilización Inicial - Espalda (Día 1-3)',
    'Ejercicios de movilidad y activación del core',
    'espalda',
    'beginner',
    1,
    JSON_ARRAY(
      JSON_OBJECT('name','Dead Bug','sets',2,'reps',10,'description','Acostado boca arriba, levanta un brazo y la pierna opuesta'),
      JSON_OBJECT('name','Activación Glúteos','sets',2,'reps',15,'description','Glute bridges acostado, contrae glúteos'),
      JSON_OBJECT('name','Estiramiento Suave','sets',1,'reps','3 min','description','Flexibilidad suave sin rebotes')
    ),
    15,
    'Evita hiperextensión. Movimientos lentos y controlados.'
  ),
  (
    'Estabilización Inicial - Hombro (Día 1-3)',
    'Movimientos sin carga para estabilidad',
    'hombro',
    'beginner',
    1,
    JSON_ARRAY(
      JSON_OBJECT('name','Rotaciones de Hombro','sets',2,'reps',12,'description','Rotaciones lentas hacia adelante y atrás'),
      JSON_OBJECT('name','Elevación Frontal','sets',2,'reps',10,'description','Levanta brazos al frente sin peso'),
      JSON_OBJECT('name','Activación Escapular','sets',2,'reps',12,'description','Encoge los hombros hacia las orejas')
    ),
    12,
    'Sin pesos. Movimientos suaves y controlados.'
  );

-- ------------------------------------------------------------
-- Vistas opcionales (ejemplo): Últimas métricas por usuario
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW vista_ultima_metrica AS
SELECT m.*
FROM metricas_usuario m
JOIN (
  SELECT usuario_id, MAX(creado_en) AS max_fecha
  FROM metricas_usuario
  GROUP BY usuario_id
) ult ON ult.usuario_id = m.usuario_id AND ult.max_fecha = m.creado_en;

-- ------------------------------------------------------------
-- Notas:
-- - Ajusta ENUMs si ampliarás valores.
-- - Para mayor rendimiento, considera usar BINARY(16) para UUID almacenando UNHEX(REPLACE(UUID(),'-','')).
-- - Implementa índices adicionales según consultas reales.
-- ------------------------------------------------------------
