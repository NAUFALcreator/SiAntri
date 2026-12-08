package com.siantri.app

import android.content.Context
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "com.siantri.app/storage"
    private val prefsName = "siantri_flutter_prefs"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                val prefs = getSharedPreferences(prefsName, Context.MODE_PRIVATE)
                val key = call.argument<String>("key")
                when (call.method) {
                    "getString" -> {
                        if (key == null) {
                            result.success(null)
                        } else {
                            result.success(prefs.getString(key, null))
                        }
                    }
                    "setString" -> {
                        val value = call.argument<String>("value")
                        if (key != null && value != null) {
                            prefs.edit().putString(key, value).apply()
                        }
                        result.success(null)
                    }
                    "remove" -> {
                        if (key != null) {
                            prefs.edit().remove(key).apply()
                        }
                        result.success(null)
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
