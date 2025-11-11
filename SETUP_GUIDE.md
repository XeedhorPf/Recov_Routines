# Guía de Configuración - Recov-Routines MVP

## Descripción General
Recov-Routines es una plataforma web de rehabilitación post-lesión que combina:
- Calculadora de IMC/TMB
- Rutinas de rehabilitación precargadas
- Generador de recetas con IA (Gemini)
- Seguimiento de hidratación diaria

## Requisitos Previos

1. **Supabase**: Ya configurado con:
   - Base de datos con tablas: `profiles`, `user_metrics`, `recovery_routines`, `user_routine_progress`, `water_intake`
   - Autenticación: Email/Password
   - RLS habilitado en todas las tablas

2. **Google Gemini API**: Necesitas obtener una clave API

## Configuración de Google Gemini API

### Paso 1: Obtener la API Key
1. Ve a [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Haz clic en "Create API Key"
3. Copia tu API Key

### Paso 2: Configurar la Edge Function
La Edge Function `generate-recipes` está desplegada en Supabase y necesita la variable de entorno `GEMINI_API_KEY`.

Para configurarla:
1. Ve al Dashboard de Supabase
2. Navega a: **Functions** → **generate-recipes** → **Configuration**
3. En la sección "Environment Variables", agrega:
   - **Name**: `GEMINI_API_KEY`
   - **Value**: Tu API Key de Gemini (la que copiaste en Paso 1)
4. Haz clic en "Save"

## Características Implementadas

### 1. Autenticación (LoginForm)
- Registro e inicio de sesión con email/contraseña
- Gestión de sesiones automática
- Logout seguro

### 2. Calculadora de Métricas (IMCCalculator)
- Cálculo automático de IMC y TMB
- Cálculo de calorías diarias recomendadas
- Historial de métricas guardado en base de datos

### 3. Selección de Zona de Lesión
- 3 opciones: Rodilla, Espalda, Hombro
- Se guarda en el perfil del usuario

### 4. Rutinas de Rehabilitación (RoutinesList)
- Ejercicios precargados por zona
- Ejercicios de baja intensidad para días 1-3
- Seguimiento de completitud diaria
- Información de seguridad incluida

### 5. Generador de Recetas con IA (RecipeGenerator)
- Llamadas a Gemini API a través de Edge Function
- Genera 3 recetas personalizadas por solicitud
- Recetas adaptadas a objetivo calórico e historia de lesión
- Información de ingredientes, preparación y beneficios

### 6. Seguimiento de Agua (WaterTracker)
- Meta de 8 vasos diarios
- Contador interactivo
- Progreso visual con barra de porcentaje
- Celebración cuando se alcanza la meta

### 7. Dashboard
- Resumen de métricas principales
- Guía de cómo funciona la plataforma
- Consejos de seguridad

## Estructura del Proyecto

```
src/
├── components/
│   ├── Auth/
│   │   └── LoginForm.tsx
│   ├── Calculator/
│   │   └── IMCCalculator.tsx
│   ├── Dashboard/
│   │   └── Dashboard.tsx
│   ├── Layout/
│   │   └── MainLayout.tsx
│   ├── Nutrition/
│   │   └── RecipeGenerator.tsx
│   ├── Routines/
│   │   └── RoutinesList.tsx
│   └── Water/
│       └── WaterTracker.tsx
├── hooks/
│   ├── useAuth.ts
│   └── useProfile.ts
├── lib/
│   ├── auth.ts
│   ├── calculations.ts
│   └── supabase.ts
└── App.tsx
```

## Flujo de Uso

1. **Usuario nuevo**:
   - Crea cuenta con email/contraseña
   - Accede al Dashboard

2. **Configuración inicial**:
   - Calcula métricas (IMC/TMB) en sección "Métricas"
   - Selecciona zona de lesión
   - Se guardan automáticamente

3. **Rutina diaria**:
   - Ve a "Rutinas" y realiza ejercicios
   - Marca ejercicios como completados
   - Va a "Nutrición" para ver recetas generadas por IA
   - Trackea agua en "Agua"

## Información sobre Rutinas Precargadas

Las rutinas están divididas en 3 zonas de lesión y en progresión por días:

### Rodilla (Días 1-3)
- Activación de Cuádriceps
- Elevación de Talón
- Caminata Lenta

### Espalda (Días 1-3)
- Dead Bug
- Activación Glúteos
- Estiramiento Suave

### Hombro (Días 1-3)
- Rotaciones de Hombro
- Elevación Frontal
- Activación Escapular

## Notas de Seguridad

- Todas las rutinas son de BAJO RIESGO para fase inicial
- Se recomienda consultar con fisioterapeuta
- El sistema NO reemplaza profesionales de salud
- Las recetas generadas son sugerencias, no prescripciones médicas

## Troubleshooting

### Las recetas no se generan
1. Verifica que `GEMINI_API_KEY` esté configurada en Supabase
2. Comprueba que hayas calculado tus métricas primero
3. Revisa la consola del navegador para mensajes de error

### Los ejercicios no se marcan como completados
1. Asegúrate que hayas seleccionado una zona de lesión
2. Verifica que hayas iniciado sesión correctamente
3. Comprueba la RLS en la tabla `user_routine_progress`

### El IMC no se calcula correctamente
1. Verifica que todos los campos estén completos (peso, altura, edad)
2. Usa unidades correctas (kg, cm, años)
3. Revisa los cálculos con una calculadora externa

## Variables de Entorno Necesarias

Ya están configuradas en `.env`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

No agregues estas manualmente - ya están en el proyecto.

## Próximas Mejoras Posibles

1. Progresión automática de rutinas (días 4-7, 8-14, etc.)
2. Historial de recetas favoritas
3. Comparación de progreso a través del tiempo
4. Integraciones con wearables
5. Notificaciones push
6. Sistema de logros/badges
7. Comunidad de usuarios
