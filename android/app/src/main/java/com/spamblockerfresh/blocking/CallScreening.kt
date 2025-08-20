package com.spamblockerfresh.blocking

import android.Manifest
import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import androidx.annotation.RequiresApi
import org.json.JSONArray
import org.json.JSONObject
import android.content.Intent

@RequiresApi(Build.VERSION_CODES.Q)
class CallScreening : CallScreeningService() {

  private val prefs: SharedPreferences by lazy {
    getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
  }

  override fun onScreenCall(callDetails: Call.Details) {
    val number = callDetails.handle?.schemeSpecificPart ?: return allow(callDetails)

    // If user hasn’t granted role or we lack permission, allow
    if (!hasRequiredPermission()) return allow(callDetails)

    // Whitelist check
    if (isWhitelisted(number)) return allow(callDetails)

    // Prefix check
    if (matchesBlockedPrefix(number)) {
      recordBlockedEvent(number)
      val response = CallResponse.Builder()
        .setDisallowCall(true)
        .setRejectCall(true)
        .setSilenceCall(true)
        .setSkipCallLog(true)
        .setSkipNotification(true)
        .build()
      respondToCall(callDetails, response)
      return
    }

    allow(callDetails)
  }

  private fun hasRequiredPermission(): Boolean {
    // CallScreeningService can inspect incoming numbers without READ_PHONE_STATE.
    // Avoid gating behavior on runtime permission to ensure blocking works out of the box.
    return true
  }

  private fun allow(callDetails: Call.Details) {
    val response = CallResponse.Builder()
      .setDisallowCall(false)
      .build()
    respondToCall(callDetails, response)
  }

  private fun isWhitelisted(number: String): Boolean {
    val json = prefs.getString(KEY_WHITELIST, "[]")
    val arr = JSONArray(json)
    for (i in 0 until arr.length()) {
      val obj = arr.getJSONObject(i)
      val n = obj.optString("phoneNumber")
      if (numbersMatch(number, n)) return true
    }
    return false
  }

  private fun matchesBlockedPrefix(number: String): Boolean {
    val json = prefs.getString(KEY_PREFIXES, "[]")
    val arr = JSONArray(json)
    val cleanNum = clean(number)
    for (i in 0 until arr.length()) {
      val obj = arr.getJSONObject(i)
      if (!obj.optBoolean("isActive", true)) continue
      val prefix = obj.optString("prefix")
      if (cleanNum.startsWith(clean(prefix))) return true
    }
    return false
  }

  private fun clean(s: String?): String = (s ?: "").replace(Regex("[^+\\d]"), "")

  private fun numbersMatch(a: String?, b: String?): Boolean {
    val ca = clean(a)
    val cb = clean(b)
    if (ca == cb) return true
    return ca.endsWith(cb) || cb.endsWith(ca)
  }

  private fun recordBlockedEvent(number: String) {
    try {
      val json = prefs.getString(KEY_BLOCK_LOG, "[]")
      val arr = JSONArray(json)
      val ts = System.currentTimeMillis()
      val obj = JSONObject()
        .put("number", number)
        .put("timestamp", ts)
      arr.put(obj)
      prefs.edit().putString(KEY_BLOCK_LOG, arr.toString()).apply()

      // Notify app (if running) so UI can refresh immediately
      val i = Intent(ACTION_BLOCKED_CALL)
        .putExtra(EXTRA_NUMBER, number)
        .putExtra(EXTRA_TIMESTAMP, ts)
      sendBroadcast(i)
    } catch (_: Throwable) {
      // best-effort logging; ignore failures
    }
  }

  companion object {
    private const val PREFS_NAME = "CallBlockerPrefs"
    private const val KEY_PREFIXES = "blockedPrefixes"
    private const val KEY_WHITELIST = "whitelist"
    private const val KEY_BLOCK_LOG = "blockedLog"
    const val ACTION_BLOCKED_CALL = "com.spamblockerfresh.blocked_call"
    const val EXTRA_NUMBER = "number"
    const val EXTRA_TIMESTAMP = "timestamp"
  }
}


