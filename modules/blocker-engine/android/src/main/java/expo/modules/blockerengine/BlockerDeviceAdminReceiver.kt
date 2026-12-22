package expo.modules.blockerengine

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * Device Administrator receiver used strictly for OS-level Uninstall Protection.
 * Prevents App Blocker from being uninstalled impulsively while active.
 */
class BlockerDeviceAdminReceiver : DeviceAdminReceiver() {
  override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
    return "Perlindungan Uninstall aktif. Nonaktifkan fitur ini lewat Pengaturan di dalam aplikasi App Blocker."
  }
}
