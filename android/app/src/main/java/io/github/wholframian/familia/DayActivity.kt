package io.github.wholframian.familia

import android.app.Activity
import android.content.Intent
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.time.LocalDate

/** Ventanita al tocar un día del widget de calendario: sus eventos y «Añadir evento». */
class DayActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_day)
        val day = intent.getStringExtra(CalendarioWidget.EXTRA_DAY)?.let { runCatching { LocalDate.parse(it) }.getOrNull() } ?: LocalDate.now()
        findViewById<TextView>(R.id.day_title).text = CalendarGrid.dayLabel(day)

        val box = findViewById<LinearLayout>(R.id.day_events)
        val events = CalendarGrid.eventsByDay(this)[day].orEmpty()
        if (events.isEmpty()) {
            box.addView(TextView(this).apply {
                text = "Nada en el calendario este día"
                setTextColor(0xFF78716C.toInt())
                setPadding(0, dp(8), 0, dp(8))
            })
        }
        events.forEach { e ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(6), 0, dp(6))
            }
            row.addView(TextView(this).apply {
                width = dp(5); height = dp(34)
                background = GradientDrawable().apply { cornerRadius = dp(3).toFloat(); setColor(CalendarGrid.color(e.optString("color"))) }
            })
            val time = e.optString("time").takeIf { it.isNotEmpty() && it != "null" }
            val end = e.optString("end").takeIf { it.isNotEmpty() && it != "null" }
            row.addView(TextView(this).apply {
                text = time?.let { if (end != null) "$it\n$end" else it } ?: "Todo\nel día"
                setTextColor(0xFF57534E.toInt())
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                width = dp(58)
                setPadding(dp(10), 0, 0, 0)
            })
            val emoji = e.optString("emoji").takeIf { it.isNotEmpty() && it != "null" }?.plus(" ") ?: ""
            val details = listOfNotNull(
                e.optString("type").takeIf { it.isNotEmpty() && it != "null" },
                e.optString("who").takeIf { it.isNotEmpty() && it != "null" },
                e.optString("location").takeIf { it.isNotEmpty() && it != "null" },
            ).joinToString(" · ")
            row.addView(TextView(this).apply {
                text = "$emoji${e.optString("title")}" + if (details.isNotEmpty()) "\n$details" else ""
                setTextColor(0xFF1C1917.toInt())
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            })
            box.addView(row)
        }

        findViewById<Button>(R.id.day_add).setOnClickListener {
            startActivity(Intent(this, AddEventActivity::class.java).putExtra(CalendarioWidget.EXTRA_DAY, day.toString()))
            finish()
        }
        findViewById<Button>(R.id.day_open).setOnClickListener {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.APP_URL + "calendario")))
            finish()
        }
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
}
