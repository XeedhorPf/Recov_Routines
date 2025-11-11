Recov-Routines

Aplicación de rehabilitación y seguimiento de métricas sobre stack: React + Vite + Tailwind (frontend) y Express + MySQL (backend). Supabase fue totalmente removido.

## Contenido
1. Esquema MySQL (`mysql_schema.sql`)
2. Backend Express (`server/index.js`)
3. Frontend React (Vite + Tailwind)

## Preparar Base de Datos
Importa el archivo SQL en MySQL (XAMPP):
```cmd
mysql -u root -p < c:\Users\XEEDHOR\Downloads\Recov-Routines-main\mysql_schema.sql
```

## Archivo `.env`
Crear en la raíz:
```env
PORT=3001
DB_HOST=127.0.0.1
DB_USER=root
DB_PASSWORD=
DB_NAME=recov_routines
JWT_SECRET=tu-secreto-super-seguro
CORS_ORIGIN=http://localhost:5173
```

## Instalar Dependencias
```cmd
npm install
```
Si no se instalan las dependencias de backend (bloque `serverDependencies`), muévelas a `dependencies`.

## Ejecutar
Backend:
```cmd
npm run server
```
Frontend:
```cmd
npm run dev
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
| /api/recetas | POST | Recetas mock personalizadas |

## Variables de entorno necesarias (.env)
```env
# Backend
PORT=3001
DB_HOST=127.0.0.1
DB_USER=root
DB_PASSWORD=
DB_NAME=recov_routines
JWT_SECRET=tu-secreto-super-seguro
CORS_ORIGIN=http://localhost:5173

# Frontend
VITE_API_URL=http://localhost:3001
```

## Seguridad
- Autenticación con JWT (7 días)
- Acceso controlado por `usuario_id`
- Sin RLS (reemplazado por lógica en backend)

## Mejoras Futuras
- Validación de entrada (zod/joi)
- Tests (Jest + Supertest)
- Rate limiting, logs y manejo de errores centralizado
- Refresh tokens y roles

---
Supabase eliminado: se pueden borrar carpetas antiguas `supabase/` si aún existen.
