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
import { CookingPage } from '@/features/recipes/CookingPage'
import { PantryPage } from '@/features/pantry/PantryPage'
import { TodayPage } from '@/features/today/TodayPage'
import { ChoresPage } from '@/features/chores/ChoresPage'
import { MealPlanPage } from '@/features/mealplan/MealPlanPage'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { NotFound } from '@/pages/NotFound'

export const router = createBrowserRouter(
  [
    { path: '/login', element: <LoginPage /> },
    {
      element: <RequireAuth />,
      children: [
        { path: 'recetas/:recipeId/cocinar', element: <CookingPage /> },
        {
          element: <AppLayout />,
          children: [
            { index: true, element: <TodayPage /> },
            { path: 'tareas', element: <ChoresPage /> },
            { path: 'calendario', element: <CalendarPage /> },
            { path: 'comidas', element: <MealPlanPage /> },
            { path: 'listas', element: <ListsPage /> },
            { path: 'listas/:listId', element: <ListPage /> },
            { path: 'hogar', element: <HouseholdPage /> },
            { path: 'invitacion/:code', element: <InvitePage /> },
            { path: 'recetas', element: <RecipesPage /> },
            { path: 'recetas/nueva', element: <RecipeEditPage /> },
            { path: 'recetas/:recipeId', element: <RecipePage /> },
            { path: 'recetas/:recipeId/editar', element: <RecipeEditPage /> },
            { path: 'despensa', element: <PantryPage /> },
          ],
        },
      ],
    },
    { path: '*', element: <NotFound /> },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') },
)
