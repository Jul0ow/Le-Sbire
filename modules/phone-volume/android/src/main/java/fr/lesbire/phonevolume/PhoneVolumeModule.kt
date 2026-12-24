package fr.lesbire.phonevolume

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.view.KeyEvent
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

  override fun definition() = ModuleDefinition {
    Name("PhoneVolume")

    Function("getState") {
      mapOf(
        "step" to audio.getStreamVolume(AudioManager.STREAM_MUSIC),
        "max" to audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC),
        "fixed" to audio.isVolumeFixed,
        "playing" to audio.isMusicActive,
        "bluetooth" to audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
          .firstOrNull { it.type in BLUETOOTH }?.productName?.toString()
      )
    }

    // Drapeau 0 : sans afficher le curseur de volume du système.
    Function("setStep") { step: Int ->
      val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
      audio.setStreamVolume(AudioManager.STREAM_MUSIC, step.coerceIn(0, max), 0)
    }

    // Même signal que le bouton « suivant » d'un casque : reçu par l'app qui joue.
    Function("nextTrack") {
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_NEXT))
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_NEXT))
    }
  }

  private companion object {
    // 26 : TYPE_BLE_HEADSET, 27 : TYPE_BLE_SPEAKER (Android 12 et plus).
    val BLUETOOTH = setOf(AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, 26, 27)
  }
}
