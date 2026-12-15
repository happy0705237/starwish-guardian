plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.starwish.guardian"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.starwish.guardian"
        minSdk = 26
        targetSdk = 35
        versionCode = 31
        versionName = "3.1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        resources {
            excludes += setOf("META-INF/AL2.0", "META-INF/LGPL2.1")
        }
    }
}

dependencies {
    // 零臃肿依赖：仅依赖 Kotlin 标准库与 Android 系统内置 WebView / ServerSocket / ForegroundService API
    implementation("org.jetbrains.kotlin:kotlin-stdlib:1.9.24")
}
