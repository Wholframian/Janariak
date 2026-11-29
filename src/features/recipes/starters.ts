import { fetchCatalog } from '@/features/lists/api'
import { saveRecipe, type RecipeDraft } from './api'

type Ing = [name: string, quantity: number | null, unit: string | null, preparation?: string, optional?: boolean]
interface Starter {
  title: string
  description: string
  servings: number
  prep: number
  cook: number
  ingredients: Ing[]
  steps: [instruction: string, minutes?: number, temperature?: number][]
}

/** Recetas de ejemplo para estrenar la app; usan nombres del catálogo común. */
const STARTERS: Starter[] = [
  {
    title: 'Tortilla de patatas',
    description: 'La de siempre, jugosa por dentro.',
    servings: 4,
    prep: 15,
    cook: 30,
    ingredients: [
      ['Patata', 700, 'g', 'en láminas finas'],
      ['Huevos', 6, 'ud'],
      ['Cebolla', 1, 'ud', 'en juliana', true],
      ['Aceite de oliva', 250, 'ml'],
      ['Sal', null, null],
    ],
    steps: [
      ['Pela las patatas y córtalas en láminas finas. Pica la cebolla si la usas.'],
      ['Confita patata y cebolla en el aceite a fuego medio-bajo hasta que estén tiernas.', 20],
      ['Escúrrelas y mézclalas con los huevos batidos y sal. Deja reposar.', 5],
      ['Cuaja la tortilla en una sartén con un poco de aceite, dale la vuelta con un plato y termina.', 5],
    ],
  },
  {
    title: 'Espaguetis con tomate y albahaca',
    description: 'Cena rápida con salsa casera.',
    servings: 2,
    prep: 5,
    cook: 20,
    ingredients: [
      ['Espaguetis', 200, 'g'],
      ['Tomate triturado', 400, 'g'],
      ['Ajo', 2, 'diente', 'laminado'],
      ['Albahaca', 1, 'manojo', undefined, true],
      ['Queso parmesano', 40, 'g', 'rallado', true],
      ['Aceite de oliva', 2, 'cda'],
      ['Sal', null, null],
    ],
    steps: [
      ['Dora el ajo en el aceite sin que se queme.', 2],
      ['Añade el tomate y una pizca de sal. Cocina a fuego suave.', 15],
      ['Cuece la pasta en agua con sal el tiempo del paquete.', 10],
      ['Mezcla la pasta con la salsa y sirve con albahaca y parmesano.'],
    ],
  },
  {
    title: 'Lentejas estofadas',
    description: 'Plato de cuchara para toda la semana.',
    servings: 4,
    prep: 15,
    cook: 45,
    ingredients: [
      ['Lentejas', 300, 'g'],
      ['Chorizo', 150, 'g', 'en rodajas', true],
      ['Zanahoria', 2, 'ud', 'en dados'],
      ['Patata', 1, 'ud', 'en dados'],
      ['Cebolla', 1, 'ud', 'picada'],
      ['Pimiento verde', 1, 'ud', 'picado'],
      ['Ajo', 2, 'diente'],
      ['Pimentón', 1, 'cdta'],
      ['Laurel', 1, 'ud'],
      ['Aceite de oliva', 2, 'cda'],
    ],
    steps: [
      ['Sofríe cebolla, pimiento, ajo y zanahoria en el aceite.', 10],
      ['Añade el chorizo y el pimentón, remueve un minuto.', 1],
      ['Incorpora lentejas, patata, laurel y agua hasta cubrir. Cuece a fuego lento.', 40],
      ['Rectifica de sal y deja reposar unos minutos antes de servir.', 5],
    ],
  },
  {
    title: 'Pollo al curry',
    description: 'Suave y cremoso, con arroz blanco.',
    servings: 4,
    prep: 10,
    cook: 25,
    ingredients: [
      ['Pechuga de pollo', 600, 'g', 'en dados'],
      ['Cebolla', 1, 'ud', 'picada'],
      ['Ajo', 2, 'diente'],
      ['Jengibre', 10, 'g', 'rallado', true],
      ['Curry', 2, 'cda'],
      ['Nata para cocinar', 200, 'ml'],
      ['Tomate triturado', 200, 'g'],
      ['Arroz', 300, 'g'],
      ['Aceite de oliva', 2, 'cda'],
    ],
    steps: [
      ['Pon a cocer el arroz en agua con sal.', 18],
      ['Dora el pollo en el aceite y resérvalo.', 6],
      ['Sofríe cebolla, ajo y jengibre; añade el curry y remueve un minuto.', 6],
      ['Agrega tomate, nata y el pollo. Cocina a fuego suave.', 10],
      ['Sirve el curry con el arroz.'],
    ],
  },
]

/** Crea las recetas de ejemplo en el hogar; devuelve cuántas se crearon. */
export async function importStarterRecipes(): Promise<number> {
  const catalog = await fetchCatalog()
  const byName = new Map(catalog.map((c) => [c.name.toLowerCase(), c]))
  let created = 0
  for (const s of STARTERS) {
    const draft: RecipeDraft = {
      title: s.title,
      description: s.description,
      servings: s.servings,
      prep_minutes: s.prep,
      cook_minutes: s.cook,
      difficulty: null,
      visibility: 'household',
      image_path: null,
      source_url: '',
      tags: [],
      ingredients: s.ingredients.flatMap(([name, quantity, unit, preparation, optional]) => {
        const ing = byName.get(name.toLowerCase())
        return ing
          ? [{ ingredient_id: ing.id, name: ing.name, icon: ing.icon, quantity, unit_code: unit, preparation: preparation ?? '', is_optional: !!optional }]
          : []
      }),
      steps: s.steps.map(([instruction, minutes, temperature]) => ({
        instruction,
        minutes: minutes ?? null,
        temperature_c: temperature ?? null,
      })),
    }
    await saveRecipe(null, draft)
    created++
  }
  return created
}
