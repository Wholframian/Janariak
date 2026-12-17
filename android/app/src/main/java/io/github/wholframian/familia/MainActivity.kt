package io.github.wholframian.familia

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.TextView

/**
 * Pantalla de la app de widgets: vincular con tu cuenta de Familia y poco más.
 * La app de verdad sigue siendo la web; esto solo da vida a los widgets.
 */
class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        handleLink(intent)
        findViewById<Button>(R.id.link).setOnClickListener {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.APP_URL + "hogar?widgets=1")))
        }
        findViewById<Button>(R.id.open).setOnClickListener {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.APP_URL)))
        }
        findViewById<Button>(R.id.unlink).setOnClickListener {
            Store.setToken(this, null)
            FamiliaWidget.updateAll(this)
            render()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleLink(intent)
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    /** familia://vincular?token=… viene de «Vincular widgets» en Mi hogar. */
    private fun handleLink(intent: Intent?) {
        val uri = intent?.data ?: return
        if (uri.scheme == "familia" && uri.host == "vincular") {
            uri.getQueryParameter("token")?.takeIf { it.length >= 32 }?.let { token ->
                Store.setToken(this, token)
                Store.saveError(this, null)
                FamiliaWidget.refreshAll(this)
            }
        }
    }

    private fun render() {
        val linked = Store.token(this) != null
        findViewById<TextView>(R.id.status).text = if (linked) {
            "✅ Widgets vinculados con tu cuenta.\n\nMantén pulsado un hueco de la pantalla de inicio → Widgets → Familia, y elige Calendario, Tareas de hoy, Compra o Agenda."
        } else {
            "Para ver el calendario, tus tareas, la compra y la agenda en la pantalla de inicio, vincula los widgets con tu cuenta de Familia."
        }
        findViewById<Button>(R.id.link).text = if (linked) "Volver a vincular" else "Vincular con mi cuenta"
        findViewById<Button>(R.id.unlink).visibility = if (linked) Button.VISIBLE else Button.GONE
    }
}
