import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Plus, Search, Sparkles } from "lucide-react";
import { fetchRecipes, formatMinutes, imageUrl, totalMinutes } from "./api";
import { importStarterRecipes } from "./starters";
import { SuggestionsView } from "./SuggestionsView";
import { useProfile } from "@/features/household/api";

export function RecipesPage() {
  const [q, setQ] = useState("");
  const [params, setParams] = useSearchParams();
  const tab = params.get("ver") === "sugerencias" ? "suggest" : "all";
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const recipes = useQuery({
    queryKey: ["recipes", q],
    queryFn: () => fetchRecipes(q),
  });
  const starters = useMutation({
    mutationFn: importStarterRecipes,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recipes"] }),
  });

  const empty = !q && recipes.data?.length === 0;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Recetas</h1>
        <button
          type="button"
          onClick={() => navigate("/recetas/nueva")}
          className="flex items-center gap-1 rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-brand-800"
        >
          <Plus className="size-4" /> Nueva
        </button>
      </div>

      <div
        className="grid grid-cols-2 rounded-xl bg-stone-200/70 p-1 text-sm font-semibold"
        role="tablist"
      >
        {(
          [
            ["all", "Todas"],
            ["suggest", "¿Qué cocino?"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() =>
              setParams(key === "suggest" ? { ver: "sugerencias" } : {}, {
                replace: true,
              })
            }
            className={`rounded-lg py-2 ${tab === key ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "suggest" ? (
        <SuggestionsView
          householdId={profile?.default_household_id ?? undefined}
        />
      ) : (
        <>
          {!empty && (
            <label className="flex items-center gap-2 rounded-xl bg-white px-3 shadow-sm ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-brand-500">
              <Search className="size-5 text-stone-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar receta…"
                className="w-full bg-transparent py-3 outline-none"
                aria-label="Buscar receta"
              />
            </label>
          )}

          {recipes.error && (
            <p role="alert" className="text-red-700">
              No se pudieron cargar las recetas: {recipes.error.message}
            </p>
          )}

          {empty && (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-stone-200">
              <p className="text-5xl">🍲</p>
              <p className="font-semibold text-stone-700">
                Aún no tienes recetas
              </p>
              <p className="text-sm text-stone-500">
                Crea la primera o carga unas de ejemplo para ver cómo te dice
                qué tienes en casa y qué falta.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => starters.mutate()}
                  disabled={starters.isPending}
                  className="flex items-center gap-1 rounded-full bg-brand-100 px-4 py-2 text-sm font-semibold text-brand-800 disabled:opacity-60"
                >
                  <Sparkles className="size-4" />{" "}
                  {starters.isPending
                    ? "Cargando…"
                    : "Cargar recetas de ejemplo"}
                </button>
              </div>
              {starters.error && (
                <p className="text-sm text-red-700">{starters.error.message}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {recipes.data?.map((r) => {
              const img = imageUrl(r.image_path);
              const mins = totalMinutes(r);
              return (
                <Link
                  key={r.id}
                  to={`/recetas/${r.id}`}
                  className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200 transition active:scale-[0.98]"
                >
                  <div className="flex aspect-[4/3] items-center justify-center bg-brand-50 text-5xl">
                    {img ? (
                      <img
                        src={img}
                        alt=""
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      "🍲"
                    )}
                  </div>
                  <div className="flex flex-col gap-1 p-3">
                    <span className="line-clamp-2 font-semibold leading-tight">
                      {r.title}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-stone-500">
                      {mins > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" /> {formatMinutes(mins)}
                        </span>
                      )}
                      <span>{r.servings} rac.</span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
          {q && recipes.data?.length === 0 && (
            <p className="text-center text-sm text-stone-500">
              Ninguna receta con «{q}».
            </p>
          )}
        </>
      )}
    </section>
  );
}
