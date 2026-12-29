package io.github.wholframian.familia

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.content.res.ColorStateList
import android.os.Build
import android.os.Bundle
import android.widget.RemoteViews
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.TextStyle
import java.util.Locale
import kotlin.concurrent.thread

private val ES = Locale("es", "ES")

/** Cuadrícula del mes de lunes a domingo (5 o 6 semanas). */
object CalendarGrid {
    fun range(month: YearMonth): Pair<LocalDate, LocalDate> {
        val first = month.atDay(1)
        val from = first.minusDays((first.dayOfWeek.value - 1).toLong())
        val last = month.atEndOfMonth()
        val to = last.plusDays((7 - last.dayOfWeek.value).toLong())
        return from to to
    }

    fun days(month: YearMonth): List<LocalDate> {
        val (from, to) = range(month)
        return generateSequence(from) { it.plusDays(1) }.takeWhile { !it.isAfter(to) }.toList()
    }

    fun title(month: YearMonth) =
        month.month.getDisplayName(TextStyle.FULL_STANDALONE, ES).replaceFirstChar { it.uppercase() } + " " + month.year

    /** Eventos guardados de todos los meses descargados, agrupados por día. */
    fun eventsByDay(ctx: Context): Map<LocalDate, List<JSONObject>> {
        val out = HashMap<LocalDate, List<JSONObject>>()
        for (m in Store.calendarMonths(ctx)) out.putAll(eventsByDay(ctx, m))
        return out
    }

    /** Eventos guardados de la cuadrícula de un mes (vacío si aún no se ha descargado). */
    fun eventsByDay(ctx: Context, month: YearMonth): Map<LocalDate, List<JSONObject>> {
        val arr = Store.calendar(ctx, month)?.optJSONArray("events") ?: return emptyMap()
        return (0 until arr.length()).map { arr.getJSONObject(it) }.groupBy { LocalDate.parse(it.optString("day")) }
    }

    fun color(hex: String?) = runCatching { Color.parseColor(hex) }.getOrDefault(0xFFC2412A.toInt())

    fun dayLabel(day: LocalDate): String {
        val today = LocalDate.now()
        return when (day) {
            today -> "Hoy"
            today.plusDays(1) -> "Mañana"
            else -> day.dayOfWeek.getDisplayName(TextStyle.FULL, ES).replaceFirstChar { it.uppercase() } +
                " ${day.dayOfMonth} de " + day.month.getDisplayName(TextStyle.FULL, ES)
        }
    }
}

/**
 * Widget de calendario: el mes entero a la vista, con los eventos de cada día como etiquetas de color
 * (como en la app). Sin listas con desplazamiento: se pinta de una vez y ocupa todo el tamaño del widget.
 * Al cambiar de mes se pinta al instante con lo guardado y se actualiza por detrás.
 */
class CalendarioWidget : AppWidgetProvider() {

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(ctx, mgr, it) }
        refresh(ctx, force = true)
    }

    // Al cambiar el tamaño del widget caben más o menos eventos por día
    override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, options: Bundle) {
        render(ctx, mgr, id)
    }

    override fun onReceive(ctx: Context, intent: Intent) {
        super.onReceive(ctx, intent)
        val month = Store.calendarMonth(ctx)
        when (intent.action) {
            ACTION_PREV -> go(ctx, month.minusMonths(1))
            ACTION_NEXT -> go(ctx, month.plusMonths(1))
            ACTION_TODAY -> go(ctx, YearMonth.now())
            ACTION_REFRESH -> refresh(ctx, force = true)
        }
    }

    private fun go(ctx: Context, month: YearMonth) {
        Store.setCalendarMonth(ctx, month)
        updateAll(ctx)
        refresh(ctx, force = false)
    }

    /** Descarga el mes que se ve (si lo guardado tiene más de un minuto) y deja listos el anterior y el siguiente. */
    private fun refresh(ctx: Context, force: Boolean) {
        if (Store.token(ctx) == null) return
        val pending = goAsync()
        thread {
            try {
                val month = Store.calendarMonth(ctx)
                if (force || Store.calendar(ctx, month) == null || Store.calendarAge(ctx, month) > 60_000) {
                    Api.refreshCalendar(ctx, month)
                    if (Store.calendarMonth(ctx) == month) updateAll(ctx)
                }
                for (m in listOf(month.plusMonths(1), month.minusMonths(1))) {
                    if (Store.calendar(ctx, m) == null || Store.calendarAge(ctx, m) > 10 * 60_000) Api.refreshCalendar(ctx, m)
                }
            } finally {
                pending.finish()
            }
        }
    }

    companion object {
        const val ACTION_PREV = "io.github.wholframian.familia.CAL_PREV"
        const val ACTION_NEXT = "io.github.wholframian.familia.CAL_NEXT"
        const val ACTION_TODAY = "io.github.wholframian.familia.CAL_TODAY"
        const val ACTION_REFRESH = "io.github.wholframian.familia.CAL_REFRESH"
        const val EXTRA_DAY = "day"
        private val ACTIONS = listOf(ACTION_PREV, ACTION_NEXT, ACTION_TODAY, ACTION_REFRESH)
        private val EVENT_IDS = intArrayOf(R.id.ev1, R.id.ev2, R.id.ev3, R.id.ev4, R.id.ev5)

        fun updateAll(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            mgr.getAppWidgetIds(ComponentName(ctx, CalendarioWidget::class.java)).forEach { render(ctx, mgr, it) }
        }

        private fun broadcast(ctx: Context, action: String, id: Int) = PendingIntent.getBroadcast(
            ctx, id * 10 + ACTIONS.indexOf(action),
            Intent(ctx, CalendarioWidget::class.java).setAction(action),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        /** Texto oscuro o blanco según lo claro que sea el color de fondo (igual que en la app). */
        private fun inkOn(c: Int): Int {
            val lum = (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) / 255
            return if (lum > 0.68) 0xFF1C1917.toInt() else Color.WHITE
        }

        /** Mezcla con blanco (para los días de otros meses). */
        private fun faded(c: Int) = Color.rgb((Color.red(c) + 2 * 255) / 3, (Color.green(c) + 2 * 255) / 3, (Color.blue(c) + 2 * 255) / 3)

        /** Cuántas etiquetas de evento caben en cada día con el tamaño actual del widget. */
        private fun lanes(mgr: AppWidgetManager, id: Int, weeks: Int): Int {
            val o = mgr.getAppWidgetOptions(id)
            // En vertical manda la altura máxima; si el launcher no la da, la de la configuración por defecto
            val h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0).takeIf { it > 0 } ?: 380
            val grid = h - 8 - 6 - 40 - 18 // márgenes, cabecera y fila de L M X…
            val cell = grid / weeks
            return ((cell - 24) / 15.5).toInt().coerceIn(0, EVENT_IDS.size)
        }

        fun render(ctx: Context, mgr: AppWidgetManager, id: Int) {
            val month = Store.calendarMonth(ctx)
            val today = LocalDate.now()
            val days = CalendarGrid.days(month)
            val weeks = days.size / 7
            val events = CalendarGrid.eventsByDay(ctx, month)
            val lanes = lanes(mgr, id, weeks)

            val v = RemoteViews(ctx.packageName, R.layout.widget_calendar)
            v.setTextViewText(R.id.cal_title, CalendarGrid.title(month))
            val error = Store.error(ctx)
            val sub = when {
                Store.token(ctx) == null -> "Abre la app Familia para vincular"
                error != null -> error
                Store.calendar(ctx, month) == null -> "Cargando…"
                else -> null
            }
            v.setViewVisibility(R.id.cal_sub, if (sub == null) android.view.View.GONE else android.view.View.VISIBLE)
            v.setTextViewText(R.id.cal_sub, sub ?: "")
            v.setTextColor(R.id.cal_sub, if (error != null) 0xFFB3261E.toInt() else 0xFF78716C.toInt())
            // «Hoy» solo hace falta si se está viendo otro mes
            v.setViewVisibility(R.id.cal_today, if (month == YearMonth.from(today)) android.view.View.GONE else android.view.View.VISIBLE)

            v.setOnClickPendingIntent(R.id.cal_prev, broadcast(ctx, ACTION_PREV, id))
            v.setOnClickPendingIntent(R.id.cal_next, broadcast(ctx, ACTION_NEXT, id))
            v.setOnClickPendingIntent(R.id.cal_today, broadcast(ctx, ACTION_TODAY, id))
            // El nombre del mes abre Familia en el calendario
            val open = Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.APP_URL + "calendario"))
            v.setOnClickPendingIntent(R.id.cal_head, PendingIntent.getActivity(ctx, id * 10 + 9, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            v.setOnClickPendingIntent(R.id.cal_refresh, broadcast(ctx, ACTION_REFRESH, id))
            val add = Intent(ctx, AddEventActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (month != YearMonth.from(today)) add.putExtra(EXTRA_DAY, month.atDay(1).toString())
            v.setOnClickPendingIntent(R.id.cal_add, PendingIntent.getActivity(ctx, id, add, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))

            v.removeAllViews(R.id.cal_weeks)
            days.chunked(7).forEachIndexed { w, week ->
                val row = RemoteViews(ctx.packageName, R.layout.cal_week)
                week.forEachIndexed { i, day -> row.addView(R.id.week, cell(ctx, id, w * 7 + i, day, month, today, events[day].orEmpty(), lanes)) }
                v.addView(R.id.cal_weeks, row)
            }
            mgr.updateAppWidget(id, v)
        }

        private fun cell(ctx: Context, id: Int, pos: Int, day: LocalDate, month: YearMonth, today: LocalDate, list: List<JSONObject>, lanes: Int): RemoteViews {
            val c = RemoteViews(ctx.packageName, R.layout.cal_day)
            val inMonth = YearMonth.from(day) == month
            val weekend = day.dayOfWeek == DayOfWeek.SATURDAY || day.dayOfWeek == DayOfWeek.SUNDAY
            if (!inMonth) c.setInt(R.id.day, "setBackgroundResource", R.drawable.cal_cell_out)
            c.setTextViewText(R.id.day_num, day.dayOfMonth.toString())
            c.setTextColor(
                R.id.day_num,
                when {
                    day == today -> Color.WHITE
                    !inMonth -> 0xFFC7C2BE.toInt()
                    weekend -> 0xFF9A3322.toInt()
                    else -> 0xFF292524.toInt()
                },
            )
            if (day == today) c.setInt(R.id.day_num, "setBackgroundResource", R.drawable.cal_today)

            // Si no caben todos, la última fila se usa para «+N»
            val shown = if (list.size > lanes) (lanes - 1).coerceAtLeast(0) else list.size
            EVENT_IDS.forEachIndexed { i, evId ->
                if (i >= shown) return@forEachIndexed
                val e = list[i]
                val base = CalendarGrid.color(e.optString("color"))
                val bg = if (inMonth) base else faded(base)
                c.setViewVisibility(evId, android.view.View.VISIBLE)
                val title = e.optString("title")
                val emoji = if (e.isNull("emoji")) "" else e.optString("emoji")
                c.setTextViewText(evId, if (emoji.isNotEmpty()) "$emoji $title" else title)
                c.setTextColor(evId, inkOn(bg))
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) c.setColorStateList(evId, "setBackgroundTintList", ColorStateList.valueOf(bg))
                else c.setInt(evId, "setBackgroundColor", bg)
            }
            val hidden = list.size - shown
            if (hidden > 0) {
                c.setViewVisibility(R.id.ev_more, android.view.View.VISIBLE)
                // Sin sitio para etiquetas (widget muy bajo): un punto por evento
                c.setTextViewText(R.id.ev_more, if (shown == 0 && lanes == 0) "•".repeat(minOf(hidden, 4)) else "+$hidden")
            }

            // Toque en un día: ventanita con sus eventos y «Añadir evento»
            val open = Intent(ctx, DayActivity::class.java)
                .putExtra(EXTRA_DAY, day.toString())
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .setData(Uri.parse("familia://dia/$day"))
            c.setOnClickPendingIntent(R.id.day, PendingIntent.getActivity(ctx, id * 100 + pos, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            return c
        }
    }
}
