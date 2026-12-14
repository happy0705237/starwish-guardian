# Keep JavaScript interface bridge methods exposed to WebView
-keepclassmembers class com.starwish.guardian.MainActivity$StarAndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
