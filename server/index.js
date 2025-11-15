// Simple Express backend for Recov-Routines using MySQL (XAMPP)
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import swaggerUi from 'swagger-ui-express';
import swaggerJSDoc from 'swagger-jsdoc';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Basic hard requirements in non-dev
if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET) {
    console.warn('[WARN] JWT_SECRET no está definido. Establece un valor seguro en producción.');
  }
}

// Trust proxy for proper rate-limit and secure cookies behind reverse proxies
app.set('trust proxy', 1);

// Security & observability
app.use(helmet());
app.use(morgan('dev'));

// Allow frontend dev server
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173', credentials: false }));
app.use(express.json());

// Rate limiting (per IP)
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200, standardHeaders: true, legacyHeaders: false });
app.use('/api/', limiter);

// MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'recov_routines',
  waitForConnections: true,
  connectionLimit: 10,
});

// Ensure critical tables exist at startup to avoid runtime errors when environments miss migrations
async function ensureSchema() {
  // Minimal compatible DDL (avoid CHECK constraints for MariaDB/XAMPP compatibility)
  const ddlPrograma = `
    CREATE TABLE IF NOT EXISTS programa_adaptativo_usuario (
      id_programa INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      usuario_id INT UNSIGNED NOT NULL,
      zona_lesion VARCHAR(100) NOT NULL,
      semanas_total INT NOT NULL DEFAULT 8,
      semana_actual INT NOT NULL DEFAULT 1,
      nivel_dificultad INT NOT NULL DEFAULT 1,
      fecha_inicio DATE NOT NULL,
      fecha_ultima_actualizacion DATE NOT NULL,
      completado TINYINT(1) NOT NULL DEFAULT 0,
      dias_consecutivos_exito INT NOT NULL DEFAULT 0,
      UNIQUE KEY uniq_programa_usuario (usuario_id, zona_lesion),
      INDEX idx_programa_usuario (usuario_id),
      CONSTRAINT fk_programa_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `;
  const ddlSintomas = `
    CREATE TABLE IF NOT EXISTS diario_sintomas (
      id_registro INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      usuario_id INT UNSIGNED NOT NULL,
      fecha DATE NOT NULL,
      dolor TINYINT UNSIGNED NOT NULL,
      rigidez TINYINT UNSIGNED DEFAULT 0,
      fatiga TINYINT UNSIGNED DEFAULT 0,
      notas TEXT,
      intensidad_sugerida ENUM('ligera','normal','evitar') DEFAULT 'normal',
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_sintomas (usuario_id, fecha),
      INDEX idx_sintomas_usuario (usuario_id),
      CONSTRAINT fk_sintomas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `;
  try {
    await pool.query(ddlPrograma);
    await pool.query(ddlSintomas);
    console.log('[DB] Schema ensured (programa_adaptativo_usuario, diario_sintomas)');
  } catch (e) {
    console.warn('[DB] Could not ensure schema:', e.message);
  }
}

// Auth middleware
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No autenticado' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Token inválido' });
  }
}

// Helpers
function today() {
  return new Date().toISOString().split('T')[0];
}

function suggestedIntensity({ dolor = 0, rigidez = 0, fatiga = 0 }) {
  const values = [Number(dolor)||0, Number(rigidez)||0, Number(fatiga)||0];
  const max = Math.max(...values);
  const avg = values.reduce((a,b)=>a+b,0) / 3;
  if (max >= 9) return { level: 'ligera', reason: 'Dolor/sensación muy alta' };
  if (max >= 7 || avg >= 6) return { level: 'ligera', reason: 'Molestias elevadas o promedio alto' };
  return { level: 'normal', reason: 'Síntomas controlados' };
}

function premiumOnly(req, res, next) {
  // We rely on DB for source of truth in case token is stale
  pool.query('SELECT plan FROM usuarios WHERE id_usuario = ?', [req.user.id])
    .then(([rows]) => {
      const plan = rows[0]?.plan || 'free';
      if (plan !== 'premium') return res.status(402).json({ error: 'Requiere Premium' });
      next();
    })
    .catch((e) => res.status(500).json({ error: e.message }));
}

// OpenAPI docs (basic)
const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: '3.0.3',
    info: { title: 'Recov-Routines API', version: '1.0.0' },
    servers: [{ url: `http://localhost:${PORT}` }],
  },
  apis: [], // we build spec programmatically/minimal for now
});
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Routes
app.get('/', (_req, res) => {
  res.json({ service: 'recov-routines-api', status: 'ok', docs: ['/health', '/docs'] });
});
app.get('/health', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({ ok: rows[0].ok === 1 });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Auth
const signupSchema = z.object({
  nombre: z.string().min(2, 'Nombre demasiado corto'),
  email: z.string().email('Correo inválido'),
  password: z.string().min(6, 'Contraseña demasiado corta'),
});
app.post('/api/auth/signup', async (req, res) => {
  const parsed = signupSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
  const { nombre, email, password } = parsed.data;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    // Insert user
    const [userResult] = await pool.query(
      'INSERT INTO usuarios (nombre, correo, password_hash) VALUES (?,?,?)',
      [nombre, email, passwordHash]
    );
    const idUsuario = userResult.insertId;

    // Create default profile with provided name
    await pool.query(
      'INSERT INTO perfiles (usuario_id, nombre) VALUES (?, ?)',
      [idUsuario, nombre]
    );

  const token = jwt.sign({ id: idUsuario, email, nombre, plan: 'free' }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
  res.json({ token, user: { id: idUsuario, email, nombre, plan: 'free' } });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Correo ya registrado' });
    }
    res.status(500).json({ error: e.message });
  }
});

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'Correo y contraseña requeridos' });
  const { email, password } = parsed.data;
  try {
    const [rows] = await pool.query('SELECT * FROM usuarios WHERE correo = ?', [email]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Credenciales inválidas' });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Credenciales inválidas' });
  const token = jwt.sign({ id: user.id_usuario, email: user.correo, nombre: user.nombre, plan: user.plan || 'free' }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
  res.json({ token, user: { id: user.id_usuario, email: user.correo, nombre: user.nombre, plan: user.plan || 'free' } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
  const [rows] = await pool.query('SELECT id_usuario, nombre, correo, plan FROM usuarios WHERE id_usuario = ?', [req.user.id]);
    const u = rows[0];
    if (!u) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ user: { id: u.id_usuario, email: u.correo, nombre: u.nombre, plan: u.plan || 'free' } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Perfiles
app.get('/api/perfiles/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    // Get or create profile
    let [rows] = await pool.query('SELECT * FROM perfiles WHERE usuario_id = ?', [userId]);
    if (rows.length === 0) {
      // Seed name from usuarios if available
      const [ur] = await pool.query('SELECT nombre FROM usuarios WHERE id_usuario = ?', [userId]);
      const nombre = ur[0]?.nombre || '';
      await pool.query('INSERT INTO perfiles (usuario_id, nombre) VALUES (?,?)', [userId, nombre]);
      ;[rows] = await pool.query('SELECT * FROM perfiles WHERE usuario_id = ?', [userId]);
      return res.json(rows[0]);
    }
    const perfil = rows[0];
    // If profile name empty, sync from usuarios.nombre
    if (!perfil.nombre || String(perfil.nombre).trim() === '') {
      const [ur] = await pool.query('SELECT nombre FROM usuarios WHERE id_usuario = ?', [userId]);
      const nombre = ur[0]?.nombre || '';
      if (nombre) {
        await pool.query('UPDATE perfiles SET nombre = ? WHERE usuario_id = ?', [nombre, userId]);
        const [rows2] = await pool.query('SELECT * FROM perfiles WHERE usuario_id = ?', [userId]);
        return res.json(rows2[0]);
      }
    }
    res.json(perfil);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const updateProfileSchema = z.object({
  nombre: z.string().min(1).optional(),
  apellido: z.string().optional(),
  sexo: z.enum(['male','female','otro']).optional(),
  edad: z.number().int().min(0).max(120).nullable().optional(),
  peso_kg: z.number().min(0).max(500).nullable().optional(),
  altura_cm: z.number().min(0).max(300).nullable().optional(),
  zona_lesion: z.string().max(50).optional(),
}).strict();
app.put('/api/perfiles/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const parsed = updateProfileSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Datos de perfil inválidos' });
    const allowed = ['nombre','apellido','sexo','edad','peso_kg','altura_cm','zona_lesion'];
    const sets = [];
    const values = [];
    for (const key of allowed) if (key in parsed.data) { sets.push(`${key} = ?`); values.push(parsed.data[key]); }
    if (sets.length === 0) return res.status(400).json({ error: 'Sin cambios' });
    values.push(userId);
    await pool.query(`UPDATE perfiles SET ${sets.join(', ')} WHERE usuario_id = ?`, values);
    const [rows] = await pool.query('SELECT * FROM perfiles WHERE usuario_id = ?', [userId]);
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Métricas
const metricSchema = z.object({
  peso_kg: z.number(),
  altura_cm: z.number(),
  sexo: z.enum(['male','female']),
  edad: z.number().int(),
  tmb: z.number().optional(),
  calorias_diarias: z.number().optional(),
});
app.post('/api/metricas', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const parsed = metricSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Datos incompletos' });
    const { peso_kg, altura_cm, sexo, edad, tmb, calorias_diarias } = parsed.data;
    await pool.query(
      'INSERT INTO metricas_usuario (usuario_id, peso_kg, altura_cm, sexo, edad, tmb, calorias_diarias) VALUES (?,?,?,?,?,?,?)',
      [userId, peso_kg, altura_cm, sexo, edad, tmb ?? null, calorias_diarias ?? null]
    );
    res.status(201).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Rutinas
app.get('/api/rutinas', authMiddleware, async (req, res) => {
  try {
    const zona = String(req.query.zona || '').trim();
    const intensidad = String(req.query.intensidad || 'normal').toLowerCase();
    if (!zona) return res.json([]);
    const [rows] = await pool.query(
      'SELECT * FROM rutinas_recuperacion WHERE zona_lesion = ? ORDER BY numero_dia',
      [zona]
    );
    let data = rows;
    if (intensidad === 'ligera') {
      data = rows.map((r) => {
        let ejercicios = r.ejercicios;
        try {
          if (typeof ejercicios === 'string') ejercicios = JSON.parse(ejercicios);
        } catch {}
        if (Array.isArray(ejercicios)) {
          ejercicios = ejercicios.map((e) => {
            const ee = { ...e };
            if (typeof ee.sets === 'number') ee.sets = Math.max(1, Math.round(ee.sets * 0.6));
            if (typeof ee.reps === 'number') ee.reps = Math.max(1, Math.round(ee.reps * 0.6));
            return ee;
          });
        }
        const duracion = r.duracion_minutos ? Math.max(5, Math.round(r.duracion_minutos * 0.7)) : r.duracion_minutos;
        return {
          ...r,
          ejercicios,
          duracion_minutos: duracion,
          intensidad_aplicada: 'ligera',
          notas_seguridad: `${r.notas_seguridad || ''} \nModo ligero aplicado: reduce intensidad y escucha tu cuerpo.`,
        };
      });
    } else {
      data = rows.map((r) => ({ ...r, intensidad_aplicada: 'normal' }));
    }
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Progreso de rutina
app.get('/api/progreso/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      'SELECT rutina_id FROM progreso_rutina_usuario WHERE usuario_id = ? AND fecha_completada = ?',
      [userId, today()]
    );
    res.json(rows.map(r => r.rutina_id));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const progresoSchema = z.object({ rutina_id: z.union([z.string(), z.number()]) });
app.post('/api/progreso', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const parsed = progresoSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'rutina_id requerido' });
    const { rutina_id } = parsed.data;
    await pool.query(
      'INSERT IGNORE INTO progreso_rutina_usuario (usuario_id, rutina_id, fecha_completada) VALUES (?,?,?)',
      [userId, rutina_id, today()]
    );
    res.status(201).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Hidratación
app.get('/api/hidratacion/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      'SELECT * FROM hidratacion_diaria WHERE usuario_id = ? AND fecha = ?',
      [userId, today()]
    );
    if (rows.length === 0) return res.json(null);
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const hidratacionInitSchema = z.object({ meta_vasos: z.number().min(1).max(40).optional() });
app.post('/api/hidratacion/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const parsed = hidratacionInitSchema.safeParse(req.body || {});
    const meta_vasos = parsed.success && parsed.data.meta_vasos ? parsed.data.meta_vasos : 8;
    await pool.query(
      'INSERT INTO hidratacion_diaria (usuario_id, fecha, vasos_consumidos, meta_vasos) VALUES (?,?,?,?)',
      [userId, today(), 0, meta_vasos]
    );
    const [rows] = await pool.query(
      'SELECT * FROM hidratacion_diaria WHERE usuario_id = ? AND fecha = ?',
      [userId, today()]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      // Already exists, return current
      const [rows] = await pool.query(
        'SELECT * FROM hidratacion_diaria WHERE usuario_id = ? AND fecha = ?',
        [req.user.id, today()]
      );
      return res.json(rows[0]);
    }
    res.status(500).json({ error: e.message });
  }
});

const hidratacionUpdateSchema = z.object({ vasos_consumidos: z.number().min(0).max(100) });
app.put('/api/hidratacion/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const parsed = hidratacionUpdateSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'vasos_consumidos requerido' });
    const { vasos_consumidos } = parsed.data;
    await pool.query(
      'UPDATE hidratacion_diaria SET vasos_consumidos = ? WHERE usuario_id = ? AND fecha = ?',
      [vasos_consumidos, userId, today()]
    );
    const [rows] = await pool.query(
      'SELECT * FROM hidratacion_diaria WHERE usuario_id = ? AND fecha = ?',
      [userId, today()]
    );
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Recetas (IA Gemini) con restricciones opcionales
const recetasSchema = z.object({
  calorieGoal: z.number().min(800).max(5000).optional(),
  injuryZone: z.string().optional(),
  restrictions: z.array(z.string()).optional(), // ej: ['vegetariano','sin-gluten','sin-lactosa']
});
app.post('/api/recetas', authMiddleware, async (req, res) => {
  try {
    const parsed = recetasSchema.safeParse(req.body || {});
    const calorieGoal = parsed.success && parsed.data.calorieGoal ? parsed.data.calorieGoal : 2000;
    const injuryZone = parsed.success && parsed.data.injuryZone ? parsed.data.injuryZone : 'general';
    const restrictions = parsed.success && parsed.data.restrictions ? parsed.data.restrictions : [];

    // If Gemini API key is configured, use it for AI recipes
    if (process.env.GEMINI_API_KEY) {
      const restTxt = restrictions.length ? `\n- Restricciones: ${restrictions.join(', ')}` : '';
      const prompt = `Genera 3 ideas de recetas saludables y deliciosas para una persona en rehabilitación post-lesión.\n\nDetalles:\n- Zona de lesión: ${injuryZone}\n- Objetivo calórico: ${calorieGoal} kcal${restTxt}\n\nRequisitos:\n- Alto en proteína para recuperación muscular\n- Bajo en inflamatorios\n- Evita estrictamente ingredientes que violen las restricciones indicadas\n- Fáciles de preparar\n- Formato: JSON array con objetos que contengan {name, ingredients, preparation, calories, benefits}\n\nResponde SOLO con el JSON válido, sin explicaciones.`;

      const aiResp = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 2000 },
          }),
        }
      );

      if (!aiResp.ok) {
        console.warn('[Gemini] respuesta no OK:', aiResp.status, aiResp.statusText);
      } else {
        try {
          const data = await aiResp.json();
          const content = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
          const recipes = JSON.parse(content);
          return res.json({ recipes });
        } catch (err) {
          console.warn('[Gemini] Error parseando respuesta', err);
        }
      }
    }

    // Fallback: recetas mock
    const base = Math.round(calorieGoal / 3);
    const zona = String(injuryZone).toLowerCase();
    let recetas = [
      {
        name: `Bowl de proteínas para ${zona}`,
        ingredients: ['pollo a la plancha', 'quinoa', 'brócoli', 'aceite de oliva', 'limón'],
        preparation: 'Cocina el pollo, hierve la quinoa y saltea el brócoli. Mezcla todo y adereza con limón y aceite.',
        calories: base,
        benefits: 'Alto en proteína para recuperación muscular y bajo en grasas.'
      },
      {
        name: 'Salmón al horno con cúrcuma',
        ingredients: ['salmón', 'cúrcuma', 'pimienta', 'batatas', 'espárragos'],
        preparation: 'Hornea el salmón con especias y acompaña con batatas y espárragos asados.',
        calories: base,
        benefits: 'Omega-3 y especias antiinflamatorias para reducir dolor y mejorar recuperación.'
      },
      {
        name: 'Avena con frutos rojos',
        ingredients: ['avena', 'leche o bebida vegetal', 'frutos rojos', 'semillas de chía', 'miel'],
        preparation: 'Cocina la avena, agrega frutos rojos y chía. Endulza ligeramente con miel.',
        calories: base,
        benefits: 'Antioxidantes y carbohidratos complejos para energía sostenida.'
      }
    ];
    // Filtro básico en fallback según restricciones comunes
  const lower = restrictions.map(r=>String(r).toLowerCase());
  const avoid = new Set();
    if (lower.includes('sin-gluten')) ['trigo','pan','pasta','cebada','cuscús'].forEach(i=>avoid.add(i));
    if (lower.includes('sin-lactosa') || lower.includes('sin-lácteos') || lower.includes('sin-lacteos')) ['leche','queso','yogur','mantequilla'].forEach(i=>avoid.add(i));
    if (lower.includes('vegano')) ['pollo','salmón','carne','huevo','leche','queso','yogur','miel'].forEach(i=>avoid.add(i));
    if (lower.includes('vegetariano')) ['pollo','salmón','carne','jamón','pavo'].forEach(i=>avoid.add(i));
    if (avoid.size) {
      recetas = recetas.filter(r => !r.ingredients.some(ing => Array.from(avoid).some(a => ing.toLowerCase().includes(a))));
      if (recetas.length === 0) {
        recetas = [{
          name: 'Ensalada de legumbres antiinflamatoria',
          ingredients: ['garbanzos cocidos','espinaca','tomate','pepino','aceite de oliva','limón','pimienta'],
          preparation: 'Mezcla todos los ingredientes y adereza con limón y aceite. Alta en fibra y proteína vegetal.',
          calories: base,
          benefits: 'Apta para múltiples restricciones; buena recuperación por proteína vegetal y micronutrientes.'
        }];
      }
    }
    res.json({ recipes: recetas });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Planificador semanal (Premium)
const weeklyPlanSchema = z.object({
  calorieGoal: z.number().min(800).max(5000),
  injuryZone: z.string().optional(),
  restrictions: z.array(z.string()).optional(),
});
app.post('/api/recetas/plan-semanal', authMiddleware, premiumOnly, async (req, res) => {
  try {
    const parsed = weeklyPlanSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' });
    const { calorieGoal, injuryZone = 'general', restrictions = [] } = parsed.data;
    const perMeal = Math.round(calorieGoal / 3);

    if (process.env.GEMINI_API_KEY) {
      const restTxt = restrictions.length ? `\n- Restricciones: ${restrictions.join(', ')}` : '';
      const prompt = `Eres un planificador de comidas para recuperación de lesiones. Genera un plan SEMANAL de 7 días con 3 comidas por día (desayuno, almuerzo, cena).\n\nObjetivo calórico diario: ${calorieGoal} kcal (aprox. ${perMeal} por comida).\nZona de lesión: ${injuryZone}.${restTxt}\n\nRequisitos:\n- Alto en proteína, bajo en inflamatorios.\n- Respeta estrictamente las restricciones.\n- Entrega SOLO JSON con estructura: {\"days\":[{\"day\":1,\"breakfast\":{name,ingredients,preparation,calories,benefits},\"lunch\":{...},\"dinner\":{...}},...,{\"day\":7,...}]}.\n- No incluyas texto extra.`;
      const aiResp = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.6, maxOutputTokens: 4000 } }),
        }
      );
      if (aiResp.ok) {
        try {
          const data = await aiResp.json();
          const content = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          const json = JSON.parse(content);
          if (Array.isArray(json?.days)) return res.json(json);
        } catch (err) {
          console.warn('[Gemini weekly] parse error', err);
        }
      }
    }

    // Fallback: plan simple repetible
    const days = Array.from({ length: 7 }).map((_, i) => ({
      day: i + 1,
      breakfast: {
        name: 'Avena con frutos rojos',
        ingredients: ['avena', 'bebida vegetal', 'frutos rojos', 'chía'],
        preparation: 'Cocinar avena, añadir frutos rojos y chía.',
        calories: perMeal,
        benefits: 'Fibra y carbohidratos complejos para energía.'
      },
      lunch: {
        name: 'Bowl de quinoa y vegetales',
        ingredients: ['quinoa', 'brócoli', 'zanahoria', 'tofu o pollo', 'aceite de oliva'],
        preparation: 'Cocinar quinoa, saltear vegetales y proteína. Mezclar todo.',
        calories: perMeal,
        benefits: 'Proteína y micronutrientes útiles para recuperación.'
      },
      dinner: {
        name: 'Sopa de lentejas antiinflamatoria',
        ingredients: ['lentejas', 'apio', 'zanahoria', 'cúrcuma', 'pimienta'],
        preparation: 'Cocinar lentejas con vegetales y especias.',
        calories: perMeal,
        benefits: 'Proteína vegetal y especias antiinflamatorias.'
      }
    }));
    return res.json({ days });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Billing upgrade (demo endpoint)
app.post('/api/billing/upgrade', authMiddleware, async (req, res) => {
  try {
    await pool.query('UPDATE usuarios SET plan = \"premium\" WHERE id_usuario = ?', [req.user.id]);
    res.json({ ok: true, plan: 'premium' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Programa adaptativo Premium
const startProgramSchema = z.object({ semanas_total: z.number().min(4).max(8).optional(), zona_lesion: z.string().min(1) });
app.post('/api/adaptativo/start', authMiddleware, premiumOnly, async (req, res) => {
  try {
    const parsed = startProgramSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' });
    const { semanas_total = 8, zona_lesion } = parsed.data;
    const todayStr = today();
    await pool.query(
      'INSERT INTO programa_adaptativo_usuario (usuario_id, zona_lesion, semanas_total, semana_actual, nivel_dificultad, fecha_inicio, fecha_ultima_actualizacion, completado, dias_consecutivos_exito) VALUES (?,?,?,?,?,?,?,0,0)\n       ON DUPLICATE KEY UPDATE semanas_total=VALUES(semanas_total), zona_lesion=VALUES(zona_lesion), semana_actual=1, nivel_dificultad=1, fecha_inicio=VALUES(fecha_inicio), fecha_ultima_actualizacion=VALUES(fecha_ultima_actualizacion), completado=0, dias_consecutivos_exito=0',
      [req.user.id, zona_lesion, semanas_total, 1, 1, todayStr, todayStr]
    );
    res.status(201).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/adaptativo/state', authMiddleware, premiumOnly, async (req, res) => {
  try {
    const userId = req.user.id;
    const [[program]] = await Promise.all([
      pool.query('SELECT * FROM programa_adaptativo_usuario WHERE usuario_id = ?', [userId])
    ]);
    const prog = program?.[0] || null;
    if (!prog) return res.json({ active: false });
    // compute week based on diff days
    const start = new Date(prog.fecha_inicio);
    const diffDays = Math.floor((Date.now() - start.getTime()) / (1000*60*60*24));
    const semana_actual = Math.min(Math.floor(diffDays/7) + 1, prog.semanas_total);
    const completado = semana_actual >= prog.semanas_total ? 1 : 0;
    // Look last 7 symptoms entries
    const [sym] = await pool.query('SELECT dolor FROM diario_sintomas WHERE usuario_id = ? ORDER BY fecha DESC LIMIT 7', [userId]);
    const maxDolor = sym.length ? Math.max(...sym.map(s=>Number(s.dolor)||0)) : 0;
    let nivel_dificultad = prog.nivel_dificultad;
    let dias_consecutivos_exito = prog.dias_consecutivos_exito;
    if (sym.length === 7 && maxDolor <= 3 && completado === 0) {
      dias_consecutivos_exito = 7;
      nivel_dificultad = Math.min(5, Number(nivel_dificultad) + 1); // escala discreta 1..5
    }
    await pool.query('UPDATE programa_adaptativo_usuario SET semana_actual=?, completado=?, nivel_dificultad=?, dias_consecutivos_exito=? , fecha_ultima_actualizacion=? WHERE usuario_id = ?', [semana_actual, completado, nivel_dificultad, dias_consecutivos_exito, today(), userId]);
    const [row2] = await pool.query('SELECT * FROM programa_adaptativo_usuario WHERE usuario_id = ?', [userId]);
    res.json({ active: true, program: row2[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
// Diario de Síntomas
const sintomasSchema = z.object({
  dolor: z.number().min(0).max(10),
  rigidez: z.number().min(0).max(10).optional().default(0),
  fatiga: z.number().min(0).max(10).optional().default(0),
  notas: z.string().max(1000).optional().nullable(),
});

app.get('/api/sintomas/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      'SELECT * FROM diario_sintomas WHERE usuario_id = ? AND fecha = ?',
      [userId, today()]
    );
    const entry = rows[0] || null;
    let suggestion = { level: 'normal', reason: 'Sin registro de hoy' };
    if (entry) suggestion = suggestedIntensity(entry);
    res.json({ entry, suggestion });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/sintomas/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const parsed = sintomasSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' });
    const { dolor, rigidez, fatiga, notas } = parsed.data;
    const { level } = suggestedIntensity({ dolor, rigidez, fatiga });

    await pool.query(
      'INSERT INTO diario_sintomas (usuario_id, fecha, dolor, rigidez, fatiga, notas, intensidad_sugerida) VALUES (?,?,?,?,?,?,?)\n       ON DUPLICATE KEY UPDATE dolor=VALUES(dolor), rigidez=VALUES(rigidez), fatiga=VALUES(fatiga), notas=VALUES(notas), intensidad_sugerida=VALUES(intensidad_sugerida), actualizado_en=CURRENT_TIMESTAMP',
      [userId, today(), dolor, rigidez ?? 0, fatiga ?? 0, notas ?? null, level]
    );
    const [rows] = await pool.query(
      'SELECT * FROM diario_sintomas WHERE usuario_id = ? AND fecha = ?',
      [userId, today()]
    );
    res.status(201).json({ entry: rows[0], suggestion: { level, reason: 'Calculado por síntomas de hoy' } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/sintomas/history', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const days = Math.min(parseInt(String(req.query.days || '30'), 10) || 30, 90);
    const [rows] = await pool.query(
      'SELECT * FROM diario_sintomas WHERE usuario_id = ? AND fecha >= DATE_SUB(CURDATE(), INTERVAL ? DAY) ORDER BY fecha DESC',
      [userId, days]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Reporte resumido Premium: dolor y rutinas completadas por día
app.get('/api/report/summary', authMiddleware, premiumOnly, async (req, res) => {
  try {
    const userId = req.user.id;
    const days = Math.min(parseInt(String(req.query.days || '30'), 10) || 30, 90);
    const fromSql = 'SELECT ? as from_date'; // placeholder to keep types
    const [sym] = await pool.query(
      `SELECT fecha, MAX(dolor) AS max_dolor, AVG(dolor) AS avg_dolor
       FROM diario_sintomas
       WHERE usuario_id = ? AND fecha >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY fecha
       ORDER BY fecha ASC`,
      [userId, days]
    );
    const [prog] = await pool.query(
      `SELECT fecha_completada AS fecha, COUNT(*) AS completadas
       FROM progreso_rutina_usuario
       WHERE usuario_id = ? AND fecha_completada >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY fecha
       ORDER BY fecha ASC`,
      [userId, days]
    );
    const [programRows] = await pool.query('SELECT nivel_dificultad, semana_actual, semanas_total FROM programa_adaptativo_usuario WHERE usuario_id = ?', [userId]);
    // Build dense range
    const todayDate = new Date();
    const startDate = new Date(todayDate.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
    const symMap = new Map(sym.map(r => [String(r.fecha).slice(0,10), { max: Number(r.max_dolor)||0, avg: Math.round((Number(r.avg_dolor)||0)*10)/10 }]));
    const progMap = new Map(prog.map(r => [String(r.fecha).slice(0,10), Number(r.completadas)||0]));
    const pad = (n) => String(n).padStart(2,'0');
    const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
    const data = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate.getTime() + i*24*60*60*1000);
      const key = fmt(d);
      const s = symMap.get(key) || { max: null, avg: null };
      const c = progMap.get(key) || 0;
      data.push({ date: key, dolorMax: s.max, dolorAvg: s.avg, completadas: c });
    }
    const program = programRows?.[0] || null;
    res.json({ range: { from: fmt(startDate), to: fmt(todayDate) }, data, program });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[Error]', err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

// Start server after attempting to ensure schema
(async () => {
  await ensureSchema();
  app.listen(PORT, () => {
    console.log(`API escuchando en http://localhost:${PORT} - Docs en /docs`);
  });
})();
