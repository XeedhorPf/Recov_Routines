Recov-Routines

Asistente de recuperación física con métricas, rutinas guiadas, hidratación y nutrición inteligente.

Stack: React + Vite + Tailwind (frontend) y Express + MySQL (backend). Opcional: recetas generadas por IA (Gemini) si configuras la API key.

## Contenido
1. Esquema MySQL (`mysql_schema.sql`)
2. Backend Express (`server/index.js`)
3. Frontend React (Vite + Tailwind)

## Preparar Base de Datos
Importa el archivo SQL en MySQL (XAMPP):
```cmd
mysql -u root -p < c:\Users\XEEDHOR\Downloads\Recov-Routines-main\mysql_schema.sql
```

## Variables de entorno

Usa el archivo `.env.example` como base:
```env
cp .env.example .env
```

Frontend usa `VITE_API_URL` (por defecto http://localhost:3001). Si cambias el puerto del backend, actualízalo.

## Instalar Dependencias
```cmd
npm install
```

## Ejecutar (desarrollo)
- Backend con autoreload y frontend en paralelo (backend en puerto 3005):
```cmd
npm run dev:all
```
- O por separado:
```cmd
npm run server:dev
npm run dev
```

Backend (modo producción local):
```cmd
npm run server
```

## Flujo Básico
1. Registro (crea usuario y perfil vacío)
2. Calcular métricas (guarda en `metricas_usuario`)
3. Seleccionar zona de lesión (actualiza `perfiles.zona_lesion`)
4. Ver rutinas y marcar progreso diario
5. Seguir hidratación del día
6. Generar recetas mock para nutrición

## Endpoints principales
| Endpoint | Método | Descripción |
|----------|--------|-------------|
| /api/auth/signup | POST | Registrar usuario |
| /api/auth/login | POST | Iniciar sesión |
| /api/auth/me | GET | Datos usuario actual |
| /api/perfiles/me | GET/PUT | Obtener / actualizar perfil |
| /api/metricas | POST | Insertar métricas IMC/TMB |
| /api/rutinas?zona=rodilla | GET | Rutinas por zona |
| /api/progreso/today | GET | Rutinas completadas hoy |
| /api/progreso | POST | Marcar rutina completada |
| /api/hidratacion/today | GET/POST/PUT | Gestión hidratación del día |
| /api/recetas | POST | Recetas (IA si GEMINI_API_KEY, si no, mock) |

Documentación interactiva: abre http://localhost:3005/docs

## Seguridad
- Autenticación con JWT (7 días)
- Helmet, rate limiting y logs (morgan)
- Validación de entrada con Zod en endpoints críticos
- Acceso controlado por `usuario_id`

## Mejoras Futuras
- Tests (Jest + Supertest)
- Roles y permisos (admin/usuario)
- PWA (offline y push)
- Telemetría/analítica de producto

---
Nota: existe una función Edge en `supabase/functions/generate-recipes` equivalente al endpoint `/api/recetas` por si prefieres desplegar esa ruta en Supabase con Gemini.
