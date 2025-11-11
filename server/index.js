// Simple Express backend for Recov-Routines using MySQL (XAMPP)
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Allow frontend dev server
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173', credentials: false }));
app.use(express.json());

// MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'recov_routines',
  waitForConnections: true,
  connectionLimit: 10,
});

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

// Routes
app.get('/', (_req, res) => {
  res.json({ service: 'recov-routines-api', status: 'ok', docs: '/health, /api/*' });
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
app.post('/api/auth/signup', async (req, res) => {
  const { nombre, email, password } = req.body || {};
  if (!nombre || !email || !password) return res.status(400).json({ error: 'Nombre, correo y contraseña requeridos' });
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

    const token = jwt.sign({ id: idUsuario, email, nombre }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
    res.json({ token, user: { id: idUsuario, email, nombre } });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Correo ya registrado' });
    }
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Correo y contraseña requeridos' });
  try {
    const [rows] = await pool.query('SELECT * FROM usuarios WHERE correo = ?', [email]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Credenciales inválidas' });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Credenciales inválidas' });
    const token = jwt.sign({ id: user.id_usuario, email: user.correo, nombre: user.nombre }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
    res.json({ token, user: { id: user.id_usuario, email: user.correo, nombre: user.nombre } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id_usuario, nombre, correo FROM usuarios WHERE id_usuario = ?', [req.user.id]);
    const u = rows[0];
    if (!u) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ user: { id: u.id_usuario, email: u.correo, nombre: u.nombre } });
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

app.put('/api/perfiles/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const allowed = ['nombre','apellido','sexo','edad','peso_kg','altura_cm','zona_lesion'];
    const sets = [];
    const values = [];
    for (const key of allowed) {
      if (key in req.body) {
        sets.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    }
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
app.post('/api/metricas', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { peso_kg, altura_cm, sexo, edad, tmb, calorias_diarias } = req.body;
    if ([peso_kg, altura_cm, sexo, edad].some(v => v === undefined || v === null)) {
      return res.status(400).json({ error: 'Datos incompletos' });
    }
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
    if (!zona) return res.json([]);
    const [rows] = await pool.query(
      'SELECT * FROM rutinas_recuperacion WHERE zona_lesion = ? ORDER BY numero_dia',
      [zona]
    );
    res.json(rows);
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

app.post('/api/progreso', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { rutina_id } = req.body || {};
    if (!rutina_id) return res.status(400).json({ error: 'rutina_id requerido' });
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

app.post('/api/hidratacion/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { meta_vasos = 8 } = req.body || {};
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

app.put('/api/hidratacion/today', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { vasos_consumidos } = req.body || {};
    if (typeof vasos_consumidos !== 'number') return res.status(400).json({ error: 'vasos_consumidos requerido' });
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

// Recetas (mock simple)
app.post('/api/recetas', authMiddleware, async (req, res) => {
  const { calorieGoal = 2000, injuryZone = 'general' } = req.body || {};
  const base = Math.round(calorieGoal / 3);
  const zona = String(injuryZone).toLowerCase();
  const antiInflamatorio = ['cúrcuma', 'jengibre', 'salmón', 'aceite de oliva', 'frutos rojos'];
  const recetas = [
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
      preparation: 'Hornéa el salmón con especias y acompaña con batatas y espárragos asados.',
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
  res.json({ recipes: recetas });
});

app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});
