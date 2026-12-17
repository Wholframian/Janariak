package io.github.wholframian.familia

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.widget.RemoteViews
import android.widget.RemoteViewsService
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

    /** Eventos guardados, agrupados por día. */
    fun eventsByDay(ctx: Context): Map<LocalDate, List<JSONObject>> {
        val arr = Store.calendar(ctx)?.optJSONArray("events") ?: return emptyMap()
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

/** Widget de calendario: el mes con puntos de colores por evento. */
class CalendarioWidget : AppWidgetProvider() {

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(ctx, mgr, it) }
        refresh(ctx)
    }

    override fun onReceive(ctx: Context, intent: Intent) {
        super.onReceive(ctx, intent)
        val month = Store.calendarMonth(ctx)
        when (intent.action) {
            ACTION_PREV -> { Store.setCalendarMonth(ctx, month.minusMonths(1)); updateAll(ctx); refresh(ctx) }
            ACTION_NEXT -> { Store.setCalendarMonth(ctx, month.plusMonths(1)); updateAll(ctx); refresh(ctx) }
            ACTION_TODAY -> { Store.setCalendarMonth(ctx, YearMonth.now()); updateAll(ctx); refresh(ctx) }
            ACTION_REFRESH -> refresh(ctx)
        }
    }

    private fun refresh(ctx: Context) {
        val pending = goAsync()
        thread {
            try {
                Api.refreshCalendar(ctx)
                updateAll(ctx)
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

        fun updateAll(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, CalendarioWidget::class.java))
            if (ids.isEmpty()) return
            ids.forEach { render(ctx, mgr, it) }
            @Suppress("DEPRECATION")
            mgr.notifyAppWidgetViewDataChanged(ids, R.id.cal_grid)
        }

        private fun broadcast(ctx: Context, action: String, id: Int) = PendingIntent.getBroadcast(
            ctx, id * 10 + ACTIONS.indexOf(action),
            Intent(ctx, CalendarioWidget::class.java).setAction(action),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        fun render(ctx: Context, mgr: AppWidgetManager, id: Int) {
            val month = Store.calendarMonth(ctx)
            val v = RemoteViews(ctx.packageName, R.layout.widget_calendar)
            v.setTextViewText(R.id.cal_title, CalendarGrid.title(month))
            val error = Store.error(ctx)
            v.setTextViewText(R.id.cal_sub, error ?: if (Store.token(ctx) == null) "Abre la app Familia para vincular" else "Toca un día para ver o añadir")
            v.setTextColor(R.id.cal_sub, if (error != null) 0xFFB3261E.toInt() else 0xFF78716C.toInt())

            v.setOnClickPendingIntent(R.id.cal_prev, broadcast(ctx, ACTION_PREV, id))
            v.setOnClickPendingIntent(R.id.cal_next, broadcast(ctx, ACTION_NEXT, id))
            v.setOnClickPendingIntent(R.id.cal_title, broadcast(ctx, ACTION_TODAY, id))
            v.setOnClickPendingIntent(R.id.cal_refresh, broadcast(ctx, ACTION_REFRESH, id))
            val add = Intent(ctx, AddEventActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            v.setOnClickPendingIntent(R.id.cal_add, PendingIntent.getActivity(ctx, id, add, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))

            val service = Intent(ctx, CalendarService::class.java).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
            service.data = Uri.parse(service.toUri(Intent.URI_INTENT_SCHEME))
            @Suppress("DEPRECATION")
            v.setRemoteAdapter(R.id.cal_grid, service)
            // Toque en un día: ventanita con los eventos de ese día
            val template = Intent(ctx, DayActivity::class.java)
            v.setPendingIntentTemplate(
                R.id.cal_grid,
                PendingIntent.getActivity(ctx, id, template, PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT),
            )
            mgr.updateAppWidget(id, v)
        }
    }
}

/** Celdas del mes. */
class CalendarService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(applicationContext)

    class Factory(private val ctx: Context) : RemoteViewsFactory {
        private var days: List<LocalDate> = emptyList()
        private var month: YearMonth = YearMonth.now()
        private var events: Map<LocalDate, List<JSONObject>> = emptyMap()

        override fun onCreate() {}
        override fun onDestroy() {}
        override fun onDataSetChanged() {
            month = Store.calendarMonth(ctx)
            days = CalendarGrid.days(month)
            events = CalendarGrid.eventsByDay(ctx)
        }
        override fun getCount() = days.size
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount() = 1
        override fun getItemId(position: Int) = position.toLong()
        override fun hasStableIds() = false

        override fun getViewAt(position: Int): RemoteViews {
            val day = days[position]
            val v = RemoteViews(ctx.packageName, R.layout.cal_cell)
            val inMonth = YearMonth.from(day) == month
            val isToday = day == LocalDate.now()
            val weekend = day.dayOfWeek == DayOfWeek.SATURDAY || day.dayOfWeek == DayOfWeek.SUNDAY

            v.setTextViewText(R.id.cell_day, day.dayOfMonth.toString())
            v.setTextColor(
                R.id.cell_day,
                when {
                    isToday -> Color.WHITE
                    !inMonth -> 0xFFC7C2BE.toInt()
                    weekend -> 0xFF9A3322.toInt()
                    else -> 0xFF1C1917.toInt()
                },
            )
            v.setInt(R.id.cell_day, "setBackgroundResource", if (isToday) R.drawable.cal_today else 0)

            // Un punto por evento (hasta 4), con el color de su tipo; y el primer título si cabe
            val list = events[day].orEmpty()
            val dots = SpannableStringBuilder()
            list.take(4).forEach {
                val start = dots.length
                dots.append("●")
                dots.setSpan(ForegroundColorSpan(CalendarGrid.color(it.optString("color"))), start, dots.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            if (list.size > 4) dots.append("+")
            v.setTextViewText(R.id.cell_dots, dots)

            val first = list.firstOrNull()
            if (first != null && inMonth) {
                val t = SpannableStringBuilder(first.optString("title"))
                t.setSpan(ForegroundColorSpan(CalendarGrid.color(first.optString("color"))), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                t.setSpan(StyleSpan(Typeface.BOLD), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                v.setTextViewText(R.id.cell_title, t)
            } else {
                v.setTextViewText(R.id.cell_title, "")
            }

            v.setOnClickFillInIntent(R.id.cell, Intent().putExtra(CalendarioWidget.EXTRA_DAY, day.toString()))
            return v
        }
    }
}
