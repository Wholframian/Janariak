package io.github.wholframian.familia

import android.content.Context
import org.json.JSONObject

/** Token del dispositivo y últimos datos descargados (para pintar sin esperar a la red). */
object Store {
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("familia", Context.MODE_PRIVATE)

    fun token(ctx: Context): String? = prefs(ctx).getString("token", null)
    fun setToken(ctx: Context, token: String?) = prefs(ctx).edit().apply {
        if (token == null) remove("token").remove("data").remove("cal") else putString("token", token)
    }.apply()

    fun data(ctx: Context): JSONObject? = prefs(ctx).getString("data", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun saveData(ctx: Context, json: String) = prefs(ctx).edit().putString("data", json).putLong("at", System.currentTimeMillis()).apply()

    /** Widget de calendario: mes que se está viendo (AAAA-MM) y sus eventos. */
    fun calendarMonth(ctx: Context): java.time.YearMonth =
        prefs(ctx).getString("cal_month", null)?.let { runCatching { java.time.YearMonth.parse(it) }.getOrNull() } ?: java.time.YearMonth.now()
    fun setCalendarMonth(ctx: Context, m: java.time.YearMonth) = prefs(ctx).edit().putString("cal_month", m.toString()).apply()
    fun calendar(ctx: Context): JSONObject? = prefs(ctx).getString("cal", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun saveCalendar(ctx: Context, json: String) = prefs(ctx).edit().putString("cal", json).apply()

    fun error(ctx: Context): String? = prefs(ctx).getString("error", null)
    fun saveError(ctx: Context, msg: String?) = prefs(ctx).edit().putString("error", msg).apply()
}
