package com.simworth.app;
import android.os.Bundle;
import android.Manifest;
import android.content.pm.PackageManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.simworth.nearby.NearbyChatPlugin;
import java.util.ArrayList;
import java.util.List;
public class MainActivity extends BridgeActivity {
  private static final int MEDIA_LOCATION_PERMISSION_REQUEST = 123;
  private PermissionRequest pendingWebPermissionRequest;
  private final String[] runtimePermissions = new String[] {
    Manifest.permission.CAMERA,
    Manifest.permission.RECORD_AUDIO,
    Manifest.permission.ACCESS_FINE_LOCATION,
    Manifest.permission.ACCESS_COARSE_LOCATION,
    Manifest.permission.BLUETOOTH_SCAN,
    Manifest.permission.BLUETOOTH_CONNECT,
    Manifest.permission.BLUETOOTH_ADVERTISE,
    Manifest.permission.NEARBY_WIFI_DEVICES
  };
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(NearbyChatPlugin.class);
    super.onCreate(savedInstanceState);
    requestMissingRuntimePermissions();
    this.bridge.getWebView().setWebChromeClient(new WebChromeClient() {
      @Override
      public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
        callback.invoke(origin, ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED, false);
      }
      @Override
      public void onPermissionRequest(PermissionRequest request) {
        runOnUiThread(() -> {
          boolean wantsVideo = false;
          boolean wantsAudio = false;
          for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) wantsVideo = true;
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) wantsAudio = true;
          }
          boolean cameraGranted = !wantsVideo || ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
          boolean audioGranted = !wantsAudio || ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
          if (cameraGranted && audioGranted && (wantsVideo || wantsAudio)) {
            List<String> allowed = new ArrayList<>();
            if (wantsVideo) allowed.add(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
            if (wantsAudio) allowed.add(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
            request.grant(allowed.toArray(new String[0]));
          } else {
            pendingWebPermissionRequest = request;
            requestMissingRuntimePermissions();
          }
        });
      }
      @Override
      public void onPermissionRequestCanceled(PermissionRequest request) {
        if (pendingWebPermissionRequest == request) pendingWebPermissionRequest = null;
      }
    });
  }
  private void requestMissingRuntimePermissions() {
    List<String> missing = new ArrayList<>();
    for (String permission : runtimePermissions) {
      if (android.os.Build.VERSION.SDK_INT >= 31 &&
          (Manifest.permission.BLUETOOTH_SCAN.equals(permission) || Manifest.permission.BLUETOOTH_CONNECT.equals(permission) || Manifest.permission.BLUETOOTH_ADVERTISE.equals(permission)) ||
          android.os.Build.VERSION.SDK_INT >= 33 && Manifest.permission.NEARBY_WIFI_DEVICES.equals(permission)) {
        if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) missing.add(permission);
      } else if (!(android.os.Build.VERSION.SDK_INT < 31 &&
          (Manifest.permission.BLUETOOTH_SCAN.equals(permission) || Manifest.permission.BLUETOOTH_CONNECT.equals(permission) || Manifest.permission.BLUETOOTH_ADVERTISE.equals(permission))) &&
          !(android.os.Build.VERSION.SDK_INT < 33 && Manifest.permission.NEARBY_WIFI_DEVICES.equals(permission)) &&
          ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) missing.add(permission);
    }
    if (!missing.isEmpty()) ActivityCompat.requestPermissions(this, missing.toArray(new String[0]), MEDIA_LOCATION_PERMISSION_REQUEST);
  }
  @Override
  public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    if (requestCode == MEDIA_LOCATION_PERMISSION_REQUEST) {
      PermissionRequest pending = pendingWebPermissionRequest;
      pendingWebPermissionRequest = null;
      if (pending != null) {
        boolean allowed = true;
        List<String> granted = new ArrayList<>();
        for (String resource : pending.getResources()) {
          if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) granted.add(resource);
            else allowed = false;
          } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) granted.add(resource);
            else allowed = false;
          } else allowed = false;
        }
        if (allowed && !granted.isEmpty()) pending.grant(granted.toArray(new String[0])); else pending.deny();
      }
    }
  }
}
