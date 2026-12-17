package io.github.wholframian.familia

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import kotlin.concurrent.thread

/** Los tres widgets comparten casi todo: cambia el título, la lista y adónde lleva. */
abstract class FamiliaWidget(private val kind: String) : AppWidgetProvider() {

    abstract val title: String
    abstract val path: String
    open val canAdd = false
    open val rowsOpenApp = false

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(ctx, mgr, it) }
        refreshInBackground(ctx)
    }

    override fun onReceive(ctx: Context, intent: Intent) {
        super.onReceive(ctx, intent)
        when (intent.action) {
            ACTION_REFRESH -> refreshInBackground(ctx)
            ACTION_ROW -> {
                val id = intent.getStringExtra(EXTRA_ID) ?: return
                when (intent.getStringExtra(EXTRA_ROW)) {
                    "chore" -> runAndRefresh(ctx) { Api.toggleChore(ctx, id) }
                    "item" -> runAndRefresh(ctx) { Api.checkItem(ctx, id) }
                }
            }
        }
    }

    private fun runAndRefresh(ctx: Context, action: () -> Unit) {
        val pending = goAsync()
        thread {
            try {
                runCatching(action).onFailure { Store.saveError(ctx, it.message ?: "No se pudo guardar") }
                Api.refresh(ctx)
                updateAll(ctx)
            } finally {
                pending.finish()
            }
        }
    }

    private fun refreshInBackground(ctx: Context) = runAndRefresh(ctx) {}

    fun render(ctx: Context, mgr: AppWidgetManager, id: Int) {
        val views = RemoteViews(ctx.packageName, R.layout.widget)
        val data = Store.data(ctx)
        val error = Store.error(ctx)
        views.setTextViewText(R.id.title, title)
        views.setTextViewText(R.id.subtitle, error ?: subtitle(data))
        views.setTextColor(R.id.subtitle, if (error != null) 0xFFB3261E.toInt() else 0xFF78716C.toInt())

        views.setOnClickPendingIntent(R.id.header, openAppIntent(ctx, path, id))
        views.setOnClickPendingIntent(R.id.refresh, broadcast(ctx, Intent(ctx, javaClass).setAction(ACTION_REFRESH), id))
        if (canAdd) {
            views.setViewVisibility(R.id.add, View.VISIBLE)
            val add = Intent(ctx, AddItemActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            views.setOnClickPendingIntent(R.id.add, PendingIntent.getActivity(ctx, id, add, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        } else {
            views.setViewVisibility(R.id.add, View.GONE)
        }

        val service = Intent(ctx, RowsService::class.java)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
            .putExtra(RowsService.EXTRA_KIND, kind)
        service.data = Uri.parse(service.toUri(Intent.URI_INTENT_SCHEME))
        @Suppress("DEPRECATION")
        views.setRemoteAdapter(R.id.list, service)
        views.setEmptyView(R.id.list, R.id.empty)
        views.setTextViewText(R.id.empty, emptyText(data))
        // Tareas y compra: el toque marca la fila (broadcast). Agenda: abre la app en el navegador.
        val template = if (rowsOpenApp) {
            PendingIntent.getActivity(ctx, id, Intent(Intent.ACTION_VIEW), PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        } else {
            PendingIntent.getBroadcast(ctx, id, Intent(ctx, javaClass).setAction(ACTION_ROW), PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        }
        views.setPendingIntentTemplate(R.id.list, template)

        mgr.updateAppWidget(id, views)
    }

    abstract fun subtitle(data: org.json.JSONObject?): String
    abstract fun emptyText(data: org.json.JSONObject?): String

    companion object {
        const val ACTION_REFRESH = "io.github.wholframian.familia.REFRESH"
        const val ACTION_ROW = "io.github.wholframian.familia.ROW"
        const val EXTRA_ROW = "row"
        const val EXTRA_ID = "id"
        const val EXTRA_PATH = "path"

        private val providers = listOf(TareasWidget::class.java, CompraWidget::class.java, AgendaWidget::class.java)

        /** Repinta todos los widgets de Familia que haya en la pantalla. */
        fun updateAll(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            providers.forEach { cls ->
                val ids = mgr.getAppWidgetIds(ComponentName(ctx, cls))
                if (ids.isEmpty()) return@forEach
                val provider = cls.getDeclaredConstructor().newInstance()
                ids.forEach { provider.render(ctx, mgr, it) }
                @Suppress("DEPRECATION")
                mgr.notifyAppWidgetViewDataChanged(ids, R.id.list)
            }
            CalendarioWidget.updateAll(ctx)
        }

        /** Descarga y repinta (desde la app, tras vincular). */
        fun refreshAll(ctx: Context) = thread {
            Api.refresh(ctx)
            Api.refreshCalendar(ctx)
            updateAll(ctx)
        }

        fun openApp(ctx: Context, path: String) {
            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.APP_URL + path)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }

        private fun openAppIntent(ctx: Context, path: String, id: Int): PendingIntent =
            PendingIntent.getActivity(
                ctx, id,
                Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.APP_URL + path)),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )

        private fun broadcast(ctx: Context, intent: Intent, id: Int): PendingIntent =
            PendingIntent.getBroadcast(ctx, id, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
}

class TareasWidget : FamiliaWidget("tareas") {
    override val title = "🧹 Tareas de hoy"
    override val path = "tareas"
    override fun subtitle(data: org.json.JSONObject?): String {
        val chores = data?.optJSONArray("chores") ?: return "Toca ↻ para cargar"
        val done = (0 until chores.length()).count { chores.getJSONObject(it).optBoolean("done") }
        return "$done de ${chores.length()} hechas · toca una para marcarla"
    }
    override fun emptyText(data: org.json.JSONObject?) = if (data == null) "Abre la app Familia para vincular" else "Hoy no toca ninguna tarea 🎉"
}

class CompraWidget : FamiliaWidget("compra") {
    override val title = "🛒 Compra"
    override val path = "listas"
    override val canAdd = true
    override fun subtitle(data: org.json.JSONObject?): String {
        val list = data?.optJSONObject("list") ?: return "Toca ↻ para cargar"
        val n = list.optJSONArray("items")?.length() ?: 0
        return "${list.optString("name", "Lista")} · $n pendiente${if (n == 1) "" else "s"} · toca para comprar"
    }
    override fun emptyText(data: org.json.JSONObject?) = if (data == null) "Abre la app Familia para vincular" else "No falta nada 👌"
}

class AgendaWidget : FamiliaWidget("agenda") {
    override val title = "📅 Agenda"
    override val path = "calendario"
    override val rowsOpenApp = true
    override fun subtitle(data: org.json.JSONObject?) = if (data == null) "Toca ↻ para cargar" else "Hoy y los próximos 7 días"
    override fun emptyText(data: org.json.JSONObject?) = if (data == null) "Abre la app Familia para vincular" else "Nada en el calendario esta semana"
}
