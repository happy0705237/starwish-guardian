package com.starwish.guardian

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher

/**
 * 全屏横屏房主容器：
 * - 启动内置 LanServer 后加载 http://127.0.0.1:<port>/ 确保与 iPhone 客机同源且存档持久稳定；
 * - 注入 window.StarAndroid 原生桥接（getLanInfo / startHost / stopHost）；
 * - 妥善处理沉浸全屏、屏幕常亮与系统返回键。
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var lanServer: LanServer? = null
    private var lastBackAt: Long = 0L
    private var hostingRoom: Boolean = false
    private var backCallback: OnBackInvokedCallback? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }

        requestNotificationPermissionIfNeeded()

        val server = LanServer(assets)
        lanServer = server

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#151531"))
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            }
            overScrollMode = View.OVER_SCROLL_NEVER
            isHorizontalScrollBarEnabled = false
            isVerticalScrollBarEnabled = false
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val host = request?.url?.host ?: return false
                    return host != "127.0.0.1" && host != "localhost"
                }
            }
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = false
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                useWideViewPort = true
                loadWithOverviewMode = true
                cacheMode = WebSettings.LOAD_DEFAULT
            }
            addJavascriptInterface(StarAndroidBridge(), "StarAndroid")
        }

        setContentView(webView)
        applyImmersiveFullscreen()
        registerBackHandler()

        Thread {
            val boundPort = server.start(8765)
            runOnUiThread {
                if (!isFinishing && !isDestroyed) {
                    webView.loadUrl("http://127.0.0.1:$boundPort/")
                }
            }
        }.start()
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) webView.onResume()
    }

    override fun onPause() {
        if (::webView.isInitialized) webView.onPause()
        super.onPause()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersiveFullscreen()
    }

    override fun onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backCallback?.let { onBackInvokedDispatcher.unregisterOnBackInvokedCallback(it) }
        }
        if (hostingRoom) {
            HostService.stop(this)
            hostingRoom = false
        }
        lanServer?.stop()
        lanServer = null
        webView.removeJavascriptInterface("StarAndroid")
        webView.destroy()
        super.onDestroy()
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1001)
            }
        }
    }

    private fun applyImmersiveFullscreen() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let { controller ->
                controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                controller.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                )
        }
    }

    private fun registerBackHandler() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val cb = OnBackInvokedCallback { handleBackNavigation() }
            backCallback = cb
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                cb
            )
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        handleBackNavigation()
    }

    private fun handleBackNavigation() {
        webView.evaluateJavascript("window.StarAndroidBack ? window.StarAndroidBack() : false") { result ->
            if (result == "true") return@evaluateJavascript
            val now = System.currentTimeMillis()
            if (now - lastBackAt < 2000L) {
                finish()
            } else {
                lastBackAt = now
                Toast.makeText(this, "再按一次退出星愿守护战", Toast.LENGTH_SHORT).show()
            }
        }
    }

    inner class StarAndroidBridge {
        @JavascriptInterface
        fun getLanInfo(): String {
            return lanServer?.lanInfoJson() ?: """{"port":8765,"hosts":[{"ip":"127.0.0.1","label":"本机测试","preferred":true}]}"""
        }

        @JavascriptInterface
        fun startHost(roomCode: String?) {
            val code = (roomCode ?: "----").trim()
            runOnUiThread {
                hostingRoom = true
                HostService.start(this@MainActivity, code)
            }
        }

        @JavascriptInterface
        fun stopHost() {
            runOnUiThread {
                if (hostingRoom) {
                    hostingRoom = false
                    HostService.stop(this@MainActivity)
                }
            }
        }
    }
}
