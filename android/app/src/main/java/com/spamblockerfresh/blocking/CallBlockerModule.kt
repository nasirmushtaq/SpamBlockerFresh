package com.spamblockerfresh.blocking

import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.annotation.RequiresApi
import com.facebook.react.bridge.*

class CallBlockerModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "CallBlockerModule"

  @ReactMethod
  fun requestCallScreeningRole(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      promise.resolve(false)
      return
    }
    val roleManager = reactContext.getSystemService(Context.ROLE_SERVICE) as RoleManager
    if (roleManager.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
      if (!roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
        val intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        reactContext.startActivity(intent)
        promise.resolve(true)
      } else {
        promise.resolve(true)
      }
    } else {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun syncPrefixes(prefixesJson: String, whitelistJson: String, promise: Promise) {
    val prefs = reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .putString(KEY_PREFIXES, prefixesJson)
      .putString(KEY_WHITELIST, whitelistJson)
      .apply()
    promise.resolve(true)
  }

  @ReactMethod
  fun getBlockedLog(promise: Promise) {
    val prefs = reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val json = prefs.getString(KEY_BLOCK_LOG, "[]")
    promise.resolve(json)
  }

  @ReactMethod
  fun clearBlockedLog(promise: Promise) {
    val prefs = reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().putString(KEY_BLOCK_LOG, "[]").apply()
    promise.resolve(true)
  }

  companion object {
    private const val PREFS_NAME = "CallBlockerPrefs"
    private const val KEY_PREFIXES = "blockedPrefixes"
    private const val KEY_WHITELIST = "whitelist"
    private const val KEY_BLOCK_LOG = "blockedLog"
  }
}


