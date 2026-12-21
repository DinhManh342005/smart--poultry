package vn.edu.smartpoultry.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import vn.edu.smartpoultry.android.data.local.SessionStore
import vn.edu.smartpoultry.android.ui.MainApp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val sessionStore = SessionStore(applicationContext)
        setContent {
            MainApp(sessionStore = sessionStore)
        }
    }
}
