package com.arci.app

import android.content.Context
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class ArciPreferencesPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == ArciPreferencesModule.NAME) ArciPreferencesModule(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    val name = ArciPreferencesModule.NAME
    mapOf(
      name to ReactModuleInfo(
        name = name,
        className = ArciPreferencesModule::class.java.name,
        canOverrideExistingModule = false,
        needsEagerInit = false,
        isCxxModule = false,
        isTurboModule = false,
      ),
    )
  }
}

private class ArciPreferencesModule(context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {
  private val preferences = context.getSharedPreferences("arci", Context.MODE_PRIVATE)

  override fun getName() = NAME

  @ReactMethod
  fun getItem(key: String, promise: Promise) {
    promise.resolve(preferences.getString(key, null))
  }

  @ReactMethod
  fun setItem(key: String, value: String, promise: Promise) {
    complete(preferences.edit().putString(key, value).commit(), promise)
  }

  @ReactMethod
  fun removeItem(key: String, promise: Promise) {
    complete(preferences.edit().remove(key).commit(), promise)
  }

  private fun complete(saved: Boolean, promise: Promise) {
    if (saved) {
      promise.resolve(null)
    } else {
      promise.reject("PREFERENCES_WRITE_FAILED", "Pengaturan tidak dapat disimpan.")
    }
  }

  companion object {
    const val NAME = "ArciPreferences"
  }
}
