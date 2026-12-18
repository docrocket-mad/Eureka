package com.artificerstudios.eureka;

import android.content.Context;
import android.media.AudioManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tells the game whether the phone is on silent or vibrate. Android plays
 * media regardless of the ringer mode, so the game has to check for itself.
 */
@CapacitorPlugin(name = "Ringer")
public class RingerPlugin extends Plugin {

    @PluginMethod
    public void getMode(PluginCall call) {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        boolean silent = am != null && am.getRingerMode() != AudioManager.RINGER_MODE_NORMAL;
        JSObject ret = new JSObject();
        ret.put("silent", silent);
        call.resolve(ret);
    }
}
