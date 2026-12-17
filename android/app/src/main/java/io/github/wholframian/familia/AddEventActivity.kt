package io.github.wholframian.familia

import android.app.Activity
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.os.Bundle
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.Toast
import java.time.LocalDate
import java.time.LocalTime
import kotlin.concurrent.thread

/** Ventanita para crear un evento desde el widget de calendario. */
class AddEventActivity : Activity() {
    private var date: LocalDate = LocalDate.now()
    private var time: LocalTime? = LocalTime.of(17, 0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_add_event)
        intent.getStringExtra(CalendarioWidget.EXTRA_DAY)?.let { runCatching { LocalDate.parse(it) }.getOrNull() }?.let { date = it }

        val title = findViewById<EditText>(R.id.ev_title)
        val dateBtn = findViewById<Button>(R.id.ev_date)
        val timeBtn = findViewById<Button>(R.id.ev_time)
        val allDay = findViewById<CheckBox>(R.id.ev_all_day)
        val save = findViewById<Button>(R.id.ev_save)

        fun paint() {
            dateBtn.text = CalendarGrid.dayLabel(date)
            timeBtn.text = time?.toString() ?: "—"
            timeBtn.isEnabled = time != null
        }
        paint()

        dateBtn.setOnClickListener {
            DatePickerDialog(this, { _, y, m, d -> date = LocalDate.of(y, m + 1, d); paint() }, date.year, date.monthValue - 1, date.dayOfMonth).show()
        }
        timeBtn.setOnClickListener {
            val t = time ?: LocalTime.of(17, 0)
            TimePickerDialog(this, { _, h, min -> time = LocalTime.of(h, min); paint() }, t.hour, t.minute, true).show()
        }
        allDay.setOnCheckedChangeListener { _, checked -> time = if (checked) null else LocalTime.of(17, 0); paint() }
        findViewById<Button>(R.id.ev_cancel).setOnClickListener { finish() }

        save.setOnClickListener {
            val text = title.text.toString().trim()
            if (text.isEmpty()) {
                title.error = "Ponle un título"
                return@setOnClickListener
            }
            save.isEnabled = false
            thread {
                val result = runCatching { Api.addEvent(this, text, date.toString(), time?.toString()) }
                Store.setCalendarMonth(this, java.time.YearMonth.from(date))
                Api.refreshCalendar(this)
                Api.refresh(this)
                FamiliaWidget.updateAll(this)
                runOnUiThread {
                    Toast.makeText(
                        this,
                        if (result.isSuccess) "Añadido al calendario" else "No se pudo añadir: ${result.exceptionOrNull()?.message}",
                        Toast.LENGTH_SHORT,
                    ).show()
                    if (result.isSuccess) finish() else save.isEnabled = true
                }
            }
        }
    }
}
