package io.github.wholframian.familia

import android.app.Activity
import android.os.Bundle
import android.view.KeyEvent
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.Toast
import kotlin.concurrent.thread

/** Ventanita del botón «+» del widget de la compra. */
class AddItemActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_add)
        val input = findViewById<EditText>(R.id.name)
        val save = findViewById<Button>(R.id.save)
        fun submit() {
            val names = input.text.toString().split(",", "\n").map { it.trim() }.filter { it.isNotEmpty() }
            if (names.isEmpty()) return finish()
            save.isEnabled = false
            thread {
                val ok = runCatching { names.forEach { Api.addItem(this, it) } }.isSuccess
                Api.refresh(this)
                FamiliaWidget.updateAll(this)
                runOnUiThread {
                    Toast.makeText(this, if (ok) "Añadido a la lista" else "No se pudo añadir", Toast.LENGTH_SHORT).show()
                    finish()
                }
            }
        }
        save.setOnClickListener { submit() }
        findViewById<Button>(R.id.cancel).setOnClickListener { finish() }
        input.setOnEditorActionListener { _, action, event ->
            if (action == EditorInfo.IME_ACTION_DONE || event?.keyCode == KeyEvent.KEYCODE_ENTER) { submit(); true } else false
        }
    }
}
