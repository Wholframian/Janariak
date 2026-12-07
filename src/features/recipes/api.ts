export { formatDuration, formatMinutes } from './time'
import { Blend, CookingPot, Flame, Wind } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export type Visibility = 'private' | 'household' | 'public'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type Method = 'cocina' | 'thermomix' | 'horno' | 'airfryer'
export const METHODS: Method[] = ['cocina', 'thermomix', 'horno', 'airfryer']
export const isMethod = (v: string | null): v is Method => !!v && (METHODS as string[]).includes(v)

export interface RecipeSummary {
  id: string
  title: string
  image_path: string | null
  servings: number
  prep_minutes: number | null
  cook_minutes: number | null
  tags: string[]
  owner_id: string | null
  method: Method
  emoji: string | null
  visibility: Visibility
  difficulty: Difficulty | null
  /** Solo en el listado: para buscar por descripción e ingredientes. */
  description?: string | null
  recipe_ingredients?: { ingredient: { name: string } | null }[]
}

export interface RecipeIngredient {
  id: string
  ingredient_id: string
  quantity: number | null
  unit_code: string | null
  preparation: string | null
  group_name: string | null
  is_optional: boolean
  sort_order: number
  ingredient: { name: string; icon: string | null; category_id: number; default_unit: string | null }
}

export interface RecipeStep {
  id: string
  position: number
  title: string | null
  instruction: string
  duration_seconds: number | null
  temperature_c: number | null
  speed: string | null
  reverse_blade: boolean
  technique: string | null
}

export interface Recipe extends RecipeSummary {
  description: string | null
  household_id: string | null
  source_url: string | null
  recipe_ingredients: RecipeIngredient[]
  recipe_steps: RecipeStep[]
}

export type AvailabilityStatus = 'staple' | 'pantry' | 'in_list' | 'missing'

export interface Availability {
  recipe_ingredient_id: string
  ingredient_id: string
  name: string
  quantity: number | null
  unit_code: string | null
  is_optional: boolean
  group_name: string | null
  status: AvailabilityStatus
}

const SUMMARY = 'id, title, image_path, servings, prep_minutes, cook_minutes, tags, owner_id, method, emoji, visibility, difficulty'

/** Todas las recetas visibles (las tuyas, las de tu hogar y el recetario). Se filtran en el móvil. */
export async function fetchRecipes(): Promise<RecipeSummary[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select(`${SUMMARY}, description, recipe_ingredients(ingredient:ingredients(name))`)
    .order('title')
    .limit(2000)
  if (error) throw error
  return data as unknown as RecipeSummary[]
}

export async function copyRecipe(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('copy_recipe', { p_recipe_id: id })
  if (error) throw error
  return data as string
}

export async function fetchRecipe(id: string): Promise<Recipe> {
  const { data, error } = await supabase
    .from('recipes')
    .select(
      `${SUMMARY}, description, household_id, source_url,
       recipe_ingredients(id, ingredient_id, quantity, unit_code, preparation, group_name, is_optional, sort_order,
         ingredient:ingredients(name, icon, category_id, default_unit)),
       recipe_steps(id, position, title, instruction, duration_seconds, temperature_c, speed, reverse_blade, technique)`,
    )
    .eq('id', id)
    .order('sort_order', { referencedTable: 'recipe_ingredients' })
    .order('position', { referencedTable: 'recipe_steps' })
    .single()
  if (error) throw error
  return data as unknown as Recipe
}

export async function fetchAvailability(recipeId: string, householdId: string, servings: number): Promise<Availability[]> {
  const { data, error } = await supabase.rpc('recipe_availability', {
    p_recipe_id: recipeId,
    p_household_id: householdId,
    p_servings: servings,
  })
  if (error) throw error
  return data as Availability[]
}

export async function addRecipeToList(recipeId: string, listId: string, servings: number, includeOptional: boolean) {
  const { data, error } = await supabase.rpc('add_recipe_to_list', {
    p_recipe_id: recipeId,
    p_list_id: listId,
    p_servings: servings,
    p_use_pantry: true,
    p_include_optional: includeOptional,
  })
  if (error) throw error
  return (data ?? []) as unknown[]
}

export interface RecipeDraft {
  title: string
  description: string
  servings: number
  prep_minutes: number | null
  cook_minutes: number | null
  difficulty: Difficulty | null
  visibility: Visibility
  method: Method
  emoji: string
  image_path: string | null
  source_url: string
  tags: string[]
  ingredients: {
    ingredient_id: string
    name: string
    icon: string | null
    quantity: number | null
    unit_code: string | null
    preparation: string
    is_optional: boolean
  }[]
  steps: {
    instruction: string
    seconds: number | null
    temperature_c: number | null
    speed: string
    reverse_blade: boolean
    technique: string | null
  }[]
}

export async function saveRecipe(id: string | null, draft: RecipeDraft): Promise<string> {
  const { data, error } = await supabase.rpc('save_recipe', {
    p_id: id,
    p_data: {
      title: draft.title,
      description: draft.description,
      servings: draft.servings,
      prep_minutes: draft.prep_minutes,
      cook_minutes: draft.cook_minutes,
      difficulty: draft.difficulty,
      visibility: draft.visibility,
      method: draft.method,
      emoji: draft.emoji,
      image_path: draft.image_path,
      source_url: draft.source_url,
      tags: draft.tags,
      ingredients: draft.ingredients.map((i) => ({
        ingredient_id: i.ingredient_id,
        quantity: i.quantity,
        unit_code: i.unit_code,
        preparation: i.preparation,
        is_optional: i.is_optional,
      })),
      steps: draft.steps.map((s) => ({
        instruction: s.instruction,
        duration_seconds: s.seconds && s.seconds > 0 ? Math.round(s.seconds) : null,
        temperature_c: s.technique === 'varoma' ? 120 : s.temperature_c,
        speed: s.speed,
        reverse_blade: s.reverse_blade,
        technique: s.technique,
      })),
    },
  })
  if (error) throw error
  return data as string
}

export async function deleteRecipe(id: string) {
  const { error } = await supabase.from('recipes').delete().eq('id', id)
  if (error) throw error
}

export const imageUrl = (path: string | null) =>
  path ? supabase.storage.from('recipe-images').getPublicUrl(path).data.publicUrl : null

/** Reduce la foto (máx. 1280 px, JPEG) y la sube a recipe-images/<usuario>/. */
export async function uploadRecipeImage(file: File): Promise<string> {
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Sin sesión')
  const blob = await shrink(file, 1280)
  const path = `${auth.user.id}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('recipe-images').upload(path, blob, { contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

async function shrink(file: File, max: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), 'image/jpeg', 0.85),
  )
}

export const totalMinutes = (r: Pick<RecipeSummary, 'prep_minutes' | 'cook_minutes'>) =>
  (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0)


export const METHOD_LABEL: Record<Method, string> = { cocina: 'Cocina', thermomix: 'Thermomix', horno: 'Horno', airfryer: 'Airfryer' }
export const METHOD_ICON: Record<Method, typeof Blend> = { cocina: CookingPot, thermomix: Blend, horno: Flame, airfryer: Wind }
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Fácil', medium: 'Media', hard: 'Difícil' }
