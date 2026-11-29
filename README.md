# Janariak

Lista de la compra colaborativa, recetas inteligentes y modo cocina paso a paso. Es una PWA que se instala en el móvil.

- **Listas**: tarjetas por categoría, compartidas en tiempo real con tu hogar.
- **Recetas bidireccionales**: de una receta a la lista (añade solo lo que falta) y de tu despensa a recetas sugeridas.
- **Modo cocina**: pasos a pantalla completa con tiempos, temperaturas y raciones ajustadas.

Publicada en GitHub Pages: https://wholframian.github.io/Janariak/

## Stack

| Capa | Tecnología |
| --- | --- |
| Interfaz | React 19, TypeScript, Vite, Tailwind CSS 4, React Router |
| Datos en cliente | TanStack Query, Zustand |
| Backend | Supabase: Postgres con RLS, Auth, Realtime y Storage |
| PWA | vite-plugin-pwa (Workbox) |
| Publicación | GitHub Actions → GitHub Pages |

La app es estática: todo se ejecuta en el navegador y la seguridad de los datos la ponen las políticas RLS de Postgres. La lógica de cruce entre recetas, lista y despensa vive en funciones SQL (`supabase/migrations/*_smart_functions.sql`).

## Estructura

```
supabase/
  migrations/        esquema, RLS + tiempo real, funciones del cruce
  seed.sql           categorías, unidades y ~150 ingredientes con icono (scripts/generate_seed.py)
  tests/db_test.sql  pruebas de RLS y de las funciones (psql)
src/
  app/               router y layout con la barra inferior
  features/          un módulo por apartado: auth, lists, recipes, pantry, cooking
  components/        piezas de interfaz compartidas
  lib/               cliente Supabase y utilidades (raciones, unidades)
.github/workflows/   CI, publicación en Pages y migraciones en Supabase
```

## Desarrollo local

```bash
cp .env.example .env.local
npm install
npm run dev          # http://localhost:5173/Janariak/
npm test             # pruebas unitarias
```

Base de datos local (necesita Docker):

```bash
npx supabase db start   # Postgres con migraciones y semillas
npm run db:test         # pruebas de RLS y funciones
```

## Publicación

- Cada push a `main` compila la app y la publica en GitHub Pages (`.github/workflows/deploy.yml`).
- La base de datos se instaló pegando las migraciones en el SQL Editor de Supabase. Desde entonces GitHub y Supabase están conectados con `.github/workflows/db-migrate.yml`: cada migración nueva que entra en `main` se aplica sola (las cuatro primeras se marcan como ya aplicadas). Necesita los secretos `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD`; sin ellos el workflow avisa y no toca nada.
