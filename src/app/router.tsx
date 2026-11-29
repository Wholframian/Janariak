import { createBrowserRouter } from 'react-router'
import { AppLayout } from './AppLayout'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { LoginPage } from '@/features/auth/LoginPage'
import { ListsPage } from '@/features/lists/ListsPage'
import { ListPage } from '@/features/lists/ListPage'
import { HouseholdPage } from '@/features/household/HouseholdPage'
import { InvitePage } from '@/features/household/InvitePage'
import { RecipesPage } from '@/features/recipes/RecipesPage'
import { RecipePage } from '@/features/recipes/RecipePage'
import { RecipeEditPage } from '@/features/recipes/RecipeEditPage'
import { ComingSoon } from '@/pages/ComingSoon'
import { NotFound } from '@/pages/NotFound'

export const router = createBrowserRouter(
  [
    { path: '/login', element: <LoginPage /> },
    {
      element: <RequireAuth />,
      children: [
        {
          element: <AppLayout />,
          children: [
            { index: true, element: <ListsPage /> },
            { path: 'listas/:listId', element: <ListPage /> },
            { path: 'hogar', element: <HouseholdPage /> },
            { path: 'invitacion/:code', element: <InvitePage /> },
            { path: 'recetas', element: <RecipesPage /> },
            { path: 'recetas/nueva', element: <RecipeEditPage /> },
            { path: 'recetas/:recipeId', element: <RecipePage /> },
            { path: 'recetas/:recipeId/editar', element: <RecipeEditPage /> },
            {
              path: 'despensa',
              element: (
                <ComingSoon title="Despensa">
                  Aquí aparecerá lo que tienes en casa. Lo que marques como comprado entrará solo (Fase 2).
                </ComingSoon>
              ),
            },
          ],
        },
      ],
    },
    { path: '*', element: <NotFound /> },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') },
)
