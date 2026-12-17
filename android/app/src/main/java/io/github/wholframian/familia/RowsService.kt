package io.github.wholframian.familia

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import org.json.JSONObject
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale

/** Filas de las listas de los widgets, a partir de los últimos datos guardados. */
class RowsService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(applicationContext, intent.getStringExtra(EXTRA_KIND) ?: "tareas")

    data class Row(val title: String, val sub: String, val mark: String, val color: Int, val action: String, val id: String, val done: Boolean = false)

    class Factory(private val ctx: Context, private val kind: String) : RemoteViewsFactory {
        private var rows: List<Row> = emptyList()

        override fun onCreate() {}
        override fun onDestroy() {}
        override fun getCount() = rows.size
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount() = 1
        override fun getItemId(position: Int) = position.toLong()
        override fun hasStableIds() = false

        override fun onDataSetChanged() {
            rows = build(Store.data(ctx))
        }

        private fun color(hex: String?, fallback: Int = 0xFF4CAF50.toInt()) = runCatching { Color.parseColor(hex) }.getOrDefault(fallback)

        private fun build(data: JSONObject?): List<Row> {
            data ?: return emptyList()
            return when (kind) {
                "tareas" -> data.optJSONArray("chores").objects().map {
                    val done = it.optBoolean("done")
                    val who = it.optString("assignee").takeIf { s -> s.isNotEmpty() && s != "null" } ?: "Cualquiera"
                    Row("${it.optString("emoji")} ${it.optString("title")}", "$who · +${it.optInt("points")} ⭐", if (done) "✅" else "⬜", color(it.optString("color")), "chore", it.optString("id"), done)
                }
                "compra" -> data.optJSONObject("list")?.optJSONArray("items").objects().map {
                    val icon = it.optString("icon").takeIf { s -> s.isNotEmpty() && s != "null" } ?: "•"
                    Row("$icon ${it.optString("name")}", it.optString("qty"), "🛒", 0xFFE8664A.toInt(), "item", it.optString("id"))
                }
                else -> {
                    val today = LocalDate.parse(data.optString("today", LocalDate.now().toString()))
                    val meals = data.optJSONArray("meals").objects().map {
                        Row("🍽️ ${it.optString("title")}", "Hoy · ${it.optString("slot")}", "", 0xFFD4A017.toInt(), "open", "comidas")
                    }
                    val events = data.optJSONArray("events").objects().map {
                        val day = LocalDate.parse(it.optString("day"))
                        val label = when (day) {
                            today -> "Hoy"
                            today.plusDays(1) -> "Mañana"
                            else -> day.dayOfWeek.getDisplayName(TextStyle.SHORT, Locale("es", "ES")).replaceFirstChar { c -> c.uppercase() } + " ${day.dayOfMonth}"
                        }
                        val time = it.optString("time").takeIf { s -> s.isNotEmpty() && s != "null" } ?: "todo el día"
                        val emoji = it.optString("emoji").takeIf { s -> s.isNotEmpty() && s != "null" }?.plus(" ") ?: ""
                        Row("$emoji${it.optString("title")}", "$label · $time", "", color(it.optString("color")), "open", "calendario")
                    }
                    meals + events
                }
            }
        }

        override fun getViewAt(position: Int): RemoteViews {
            val r = rows[position]
            val v = RemoteViews(ctx.packageName, R.layout.row)
            v.setTextViewText(R.id.row_title, r.title)
            v.setTextViewText(R.id.row_sub, r.sub)
            v.setViewVisibility(R.id.row_sub, if (r.sub.isBlank()) View.GONE else View.VISIBLE)
            v.setTextViewText(R.id.row_mark, r.mark)
            v.setInt(R.id.row_bar, "setBackgroundColor", r.color)
            v.setInt(R.id.row_title, "setPaintFlags", if (r.done) android.graphics.Paint.STRIKE_THRU_TEXT_FLAG or android.graphics.Paint.ANTI_ALIAS_FLAG else android.graphics.Paint.ANTI_ALIAS_FLAG)
            v.setTextColor(R.id.row_title, if (r.done) 0xFFA8A29E.toInt() else 0xFF1C1917.toInt())
            val fill = if (r.action == "open") {
                Intent().setData(android.net.Uri.parse(BuildConfig.APP_URL + r.id))
            } else {
                Intent().putExtra(FamiliaWidget.EXTRA_ROW, r.action).putExtra(FamiliaWidget.EXTRA_ID, r.id)
            }
            v.setOnClickFillInIntent(R.id.row, fill)
            return v
        }
    }

    companion object {
        const val EXTRA_KIND = "kind"
    }
}

private fun org.json.JSONArray?.objects(): List<JSONObject> =
    if (this == null) emptyList() else (0 until length()).map { getJSONObject(it) }
