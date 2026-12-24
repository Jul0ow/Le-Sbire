package fr.lesbire.phonevolume

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.provider.Settings
import android.view.KeyEvent
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Volume multimédia du téléphone, celui que suivent Spotify et l'enceinte Bluetooth. */
class PhoneVolumeModule : Module() {
  private val audio: AudioManager
    get() {
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      return context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    }

  /** Fil à part : un fondu continue même si l'interface est occupée ou l'app en arrière-plan. */
  private val thread by lazy { HandlerThread("PhoneVolumeFade").apply { start() } }
  private val handler by lazy { Handler(thread.looper) }

  /** Fondu en cours ; ne se lit et ne s'écrit que sur `handler`. */
  private var running: Promise? = null

  private fun setStep(step: Int) {
    val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
    // Drapeau 0 : sans afficher le curseur de volume du système.
    audio.setStreamVolume(AudioManager.STREAM_MUSIC, step.coerceIn(0, max), 0)
  }

  private fun stopFade() {
    handler.removeCallbacksAndMessages(FADE)
    running?.resolve(false)
    running = null
  }

  /** Un cran après l'autre, répartis sur la durée. Rend vrai au bout, faux si un autre ordre l'arrête. */
  private fun startFade(target: Int, durationMs: Int, promise: Promise) {
    stopFade()
    val from = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
    val steps = Math.abs(target - from)
    if (steps == 0) {
      promise.resolve(true)
      return
    }
    running = promise
    val sign = if (target > from) 1 else -1
    val start = SystemClock.uptimeMillis()
    for (i in 1..steps) {
      handler.postAtTime({
        try {
          setStep(from + sign * i)
          if (i == steps) {
            running = null
            promise.resolve(true)
          }
        } catch (e: Exception) {
          handler.removeCallbacksAndMessages(FADE)
          running = null
          promise.reject("ERR_PHONE_VOLUME", e.message, e)
        }
      }, FADE, start + durationMs.toLong() * i / steps)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("PhoneVolume")

    Function("getState") {
      mapOf(
        "step" to audio.getStreamVolume(AudioManager.STREAM_MUSIC),
        "max" to audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC),
        "fixed" to audio.isVolumeFixed,
        "playing" to audio.isMusicActive,
        "names" to listOfNotNull(
          Build.MODEL,
          appContext.reactContext?.let { Settings.Global.getString(it.contentResolver, Settings.Global.DEVICE_NAME) }
        ),
        "bluetooth" to audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
          .firstOrNull { it.type in BLUETOOTH }?.productName?.toString()
      )
    }

    Function("setStep") { step: Int ->
      handler.post { stopFade() }
      setStep(step)
    }

    AsyncFunction("fadeTo") { step: Int, durationMs: Int, promise: Promise ->
      handler.post { startFade(step, durationMs, promise) }
    }

    Function("cancelFade") {
      handler.post { stopFade() }
    }

    OnDestroy {
      thread.quitSafely()
    }

    // Même signal que le bouton « suivant » d'un casque : reçu par l'app qui joue.
    Function("nextTrack") {
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_NEXT))
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_NEXT))
    }
  }

  private companion object {
    /** Étiquette des paliers en attente. */
    val FADE = Any()

    // 26 : TYPE_BLE_HEADSET, 27 : TYPE_BLE_SPEAKER (Android 12 et plus).
    val BLUETOOTH = setOf(AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, 26, 27)
  }
}
