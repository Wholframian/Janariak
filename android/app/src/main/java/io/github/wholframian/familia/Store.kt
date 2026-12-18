package io.github.wholframian.familia

import android.content.Context
import org.json.JSONObject

/** Token del dispositivo y últimos datos descargados (para pintar sin esperar a la red). */
object Store {
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("familia", Context.MODE_PRIVATE)

    fun token(ctx: Context): String? = prefs(ctx).getString("token", null)
    fun setToken(ctx: Context, token: String?) = prefs(ctx).edit().apply {
        if (token == null) {
            remove("token").remove("data").remove("cal")
            prefs(ctx).all.keys.filter { it.startsWith("cal:") || it.startsWith("cal_at:") }.forEach { remove(it) }
        } else putString("token", token)
    }.apply()

    fun data(ctx: Context): JSONObject? = prefs(ctx).getString("data", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun saveData(ctx: Context, json: String) = prefs(ctx).edit().putString("data", json).putLong("at", System.currentTimeMillis()).apply()

    /** Widget de calendario: mes que se está viendo (AAAA-MM) y sus eventos. */
    fun calendarMonth(ctx: Context): java.time.YearMonth =
        prefs(ctx).getString("cal_month", null)?.let { runCatching { java.time.YearMonth.parse(it) }.getOrNull() } ?: java.time.YearMonth.now()
    fun setCalendarMonth(ctx: Context, m: java.time.YearMonth) = prefs(ctx).edit().putString("cal_month", m.toString()).apply()
    /**
     * Eventos guardados por mes («cal:AAAA-MM»), para cambiar de mes al instante sin esperar a la red.
     * Se guardan los meses cercanos al que se ve; los demás se borran.
     */
    fun calendar(ctx: Context, m: java.time.YearMonth): JSONObject? =
        prefs(ctx).getString("cal:$m", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun calendarAge(ctx: Context, m: java.time.YearMonth): Long = System.currentTimeMillis() - prefs(ctx).getLong("cal_at:$m", 0)
    fun saveCalendar(ctx: Context, m: java.time.YearMonth, json: String) {
        val p = prefs(ctx)
        val keep = (-3L..3L).map { m.plusMonths(it).toString() }.toSet()
        val e = p.edit().putString("cal:$m", json).putLong("cal_at:$m", System.currentTimeMillis()).remove("cal")
        p.all.keys.filter { (it.startsWith("cal:") || it.startsWith("cal_at:")) && it.substringAfter(':') !in keep && it.substringAfter(':') != m.toString() }
            .forEach { e.remove(it) }
        e.apply()
    }
    fun calendarMonths(ctx: Context): List<java.time.YearMonth> =
        prefs(ctx).all.keys.filter { it.startsWith("cal:") }.mapNotNull { runCatching { java.time.YearMonth.parse(it.removePrefix("cal:")) }.getOrNull() }

    fun error(ctx: Context): String? = prefs(ctx).getString("error", null)
    fun saveError(ctx: Context, msg: String?) = prefs(ctx).edit().putString("error", msg).apply()
}
