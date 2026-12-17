package io.github.wholframian.familia

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Llama a las funciones widget_* de Supabase con el token de este dispositivo. */
object Api {
    class NotLinked(message: String) : Exception(message)

    private fun rpc(fn: String, body: JSONObject): String {
        val conn = URL("${BuildConfig.SUPABASE_URL}/rest/v1/rpc/$fn").openConnection() as HttpURLConnection
        conn.requestMethod = "POST"
        conn.connectTimeout = 10_000
        conn.readTimeout = 15_000
        conn.doOutput = true
        conn.setRequestProperty("apikey", BuildConfig.SUPABASE_KEY)
        conn.setRequestProperty("Content-Type", "application/json")
        conn.outputStream.use { it.write(body.toString().toByteArray()) }
        val code = conn.responseCode
        val text = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
        conn.disconnect()
        if (code !in 200..299) {
            val msg = runCatching { JSONObject(text).optString("message") }.getOrNull().orEmpty()
            if (msg.startsWith("Widget no válido")) throw NotLinked(msg)
            throw Exception(msg.ifEmpty { "Error $code" })
        }
        return text
    }

    private fun withToken(ctx: Context, vararg pairs: Pair<String, Any>): JSONObject {
        val token = Store.token(ctx) ?: throw NotLinked("Vincula los widgets desde la app")
        return JSONObject().put("p_token", token).also { o -> pairs.forEach { o.put(it.first, it.second) } }
    }

    /** Descarga los datos y los guarda para que los widgets los pinten. */
    fun refresh(ctx: Context) {
        try {
            Store.saveData(ctx, rpc("widget_data", withToken(ctx)))
            Store.saveError(ctx, null)
        } catch (e: NotLinked) {
            Store.saveError(ctx, e.message)
        } catch (e: Exception) {
            Store.saveError(ctx, "Sin conexión · toca ↻ para reintentar")
        }
    }

    fun toggleChore(ctx: Context, id: String) { rpc("widget_toggle_chore", withToken(ctx, "p_chore" to id)) }
    fun checkItem(ctx: Context, id: String) { rpc("widget_check_item", withToken(ctx, "p_item" to id)) }
    fun addItem(ctx: Context, name: String) { rpc("widget_add_item", withToken(ctx, "p_name" to name)) }

    fun addEvent(ctx: Context, title: String, date: String, time: String?) {
        rpc("widget_add_event", withToken(ctx, "p_title" to title, "p_date" to date, "p_time" to (time ?: "")))
    }

    /** Descarga los eventos de la cuadrícula del mes que se está viendo en el widget de calendario. */
    fun refreshCalendar(ctx: Context) {
        val (from, to) = CalendarGrid.range(Store.calendarMonth(ctx))
        try {
            Store.saveCalendar(ctx, rpc("widget_calendar", withToken(ctx, "p_from" to from.toString(), "p_to" to to.toString())))
            Store.saveError(ctx, null)
        } catch (e: NotLinked) {
            Store.saveError(ctx, e.message)
        } catch (e: Exception) {
            Store.saveError(ctx, "Sin conexión · toca ↻ para reintentar")
        }
    }
}
