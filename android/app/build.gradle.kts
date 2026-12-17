plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Datos públicos de Supabase (los mismos que usa la web). La seguridad la pone el token del widget.
val supabaseUrl = "https://ewtbvxbsrdmdmeovaztv.supabase.co"
val supabaseKey = "sb_publishable_Ca8BwC2Oq34YDKOIRgWU8w_HZUQAa91"
val appUrl = "https://wholframian.github.io/Janariak/"

android {
    namespace = "io.github.wholframian.familia"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.wholframian.familia"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
        buildConfigField("String", "SUPABASE_URL", "\"$supabaseUrl\"")
        buildConfigField("String", "SUPABASE_KEY", "\"$supabaseKey\"")
        buildConfigField("String", "APP_URL", "\"$appUrl\"")
    }

    // Firma fija para que cada versión nueva se instale encima de la anterior.
    // Es una app familiar que se instala a mano (no va a Google Play).
    signingConfigs {
        create("familia") {
            storeFile = file("familia-widgets.keystore")
            storePassword = "familia-widgets"
            keyAlias = "familia"
            keyPassword = "familia-widgets"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("familia")
        }
        debug {
            signingConfig = signingConfigs.getByName("familia")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}
