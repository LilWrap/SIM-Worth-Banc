package com.simworth.nearby;

import android.Manifest;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(
    name = "NearbyChat",
    permissions = {
        @Permission(
            alias = "nearby",
            strings = {
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_ADVERTISE,
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.NEARBY_WIFI_DEVICES
            }
        )
    }
)
public class NearbyChatPlugin extends Plugin {

    // MUST stay same on ALL phones, or they never find each other
    private static final String SERVICE_ID = "com.simworth.nearby";
    // CLUSTER = many-to-many, needed for Ludo 4 players. STAR = 1 hub only.
    private static final Strategy STRATEGY = Strategy.P2P_CLUSTER;

    private ConnectionsClient client;
    private String localHandle = "user";
    private final ConcurrentHashMap<String, String> endpointHandles = new ConcurrentHashMap<>();

    // FIX: These are ABSTRACT CLASSES in play-services-nearby:19.2.0, NOT interfaces.
    // Java CANNOT "implements" them, and CANNOT "extends" 3 classes at once.
    // So we make 3 SEPARATE callback objects instead of "implements ... , ... , ..."
    private final EndpointDiscoveryCallback discoveryCallback = new EndpointDiscoveryCallback() {
        @Override
        public void onEndpointFound(String endpointId, DiscoveredEndpointInfo info) {
            endpointHandles.put(endpointId, info.getEndpointName());
            JSObject ret = new JSObject();
            ret.put("endpointId", endpointId);
            ret.put("handle", info.getEndpointName());
            notifyListeners("onPeerFound", ret);
        }

        @Override
        public void onEndpointLost(String endpointId) {
            JSObject ret = new JSObject();
            ret.put("endpointId", endpointId);
            notifyListeners("onPeerLost", ret);
        }
    };

    private final ConnectionLifecycleCallback connectionCallback = new ConnectionLifecycleCallback() {
        @Override
        public void onConnectionInitiated(String endpointId, ConnectionInfo info) {
            endpointHandles.put(endpointId, info.getEndpointName());
            if (client != null) client.acceptConnection(endpointId, payloadCallback);
        }

        @Override
        public void onConnectionResult(String endpointId, ConnectionResolution result) {
            if (result.getStatus().isSuccess()) {
                JSObject ret = new JSObject();
                ret.put("endpointId", endpointId);
                ret.put("handle", endpointHandles.getOrDefault(endpointId, ""));
                notifyListeners("onConnected", ret);
            } else {
                JSObject ret = new JSObject();
                ret.put("endpointId", endpointId);
                ret.put("status", result.getStatus().getStatusCode());
                notifyListeners("onConnectionFailed", ret);
            }
        }

        @Override
        public void onDisconnected(String endpointId) {
            String h = endpointHandles.getOrDefault(endpointId, "");
            endpointHandles.remove(endpointId);
            JSObject ret = new JSObject();
            ret.put("endpointId", endpointId);
            ret.put("handle", h);
            notifyListeners("onDisconnected", ret);
        }
    };

    private final PayloadCallback payloadCallback = new PayloadCallback() {
        @Override
        public void onPayloadReceived(String endpointId, Payload payload) {
            if (payload.getType() != Payload.Type.BYTES) return;
            byte[] bytes = payload.asBytes();
            if (bytes == null) return;
            String text = new String(bytes, StandardCharsets.UTF_8);
            JSObject ret = new JSObject();
            ret.put("endpointId", endpointId);
            ret.put("fromHandle", endpointHandles.getOrDefault(endpointId, ""));
            ret.put("text", text);
            notifyListeners("onMessage", ret);
        }

        @Override
        public void onPayloadTransferUpdate(String endpointId, PayloadTransferUpdate update) {
            // Byte payload delivery is complete when remote side receives it.
        }
    };

    @PluginMethod
    public void start(PluginCall call) {
        localHandle = call.getString("handle", "user");
        if (localHandle == null || localHandle.trim().isEmpty()) localHandle = "user";
        localHandle = localHandle.trim();
        requestPermissionForAlias("nearby", call, "nearbyPermissionResult");
    }

    @PermissionCallback
    private void nearbyPermissionResult(PluginCall call) {
        if (getPermissionState("nearby") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("Nearby permissions were not granted");
            return;
        }
        startNearby(call);
    }

    private void startNearby(PluginCall call) {
        client = Nearby.getConnectionsClient(getContext());
        if (client == null) {
            call.reject("Nearby Connections unavailable");
            return;
        }
        AdvertisingOptions advertising = new AdvertisingOptions.Builder().setStrategy(STRATEGY).build();
        DiscoveryOptions discovery = new DiscoveryOptions.Builder().setStrategy(STRATEGY).build();

        // FIX: pass connectionCallback, NOT "this"
        client.startAdvertising(localHandle, SERVICE_ID, connectionCallback, advertising)
            .addOnFailureListener(e -> call.reject("Nearby advertise failed: " + e.getMessage()));
        // FIX: pass discoveryCallback, NOT "this"
        client.startDiscovery(SERVICE_ID, discoveryCallback, discovery)
            .addOnFailureListener(e -> call.reject("Nearby discovery failed: " + e.getMessage()))
            .addOnSuccessListener(v -> {
                JSObject ret = new JSObject();
                ret.put("started", true);
                ret.put("handle", localHandle);
                call.resolve(ret);
            });
    }

    @PluginMethod
    public void connect(PluginCall call) {
        String endpointId = call.getString("endpointId");
        if (endpointId == null || endpointId.isEmpty()) {
            call.reject("endpointId is required");
            return;
        }
        if (client == null) client = Nearby.getConnectionsClient(getContext());
        // FIX: 19.2.0 wants byte[] endpointInfo, NOT String - use getBytes()
        // FIX: pass connectionCallback, NOT "this"
        client.requestConnection(localHandle.getBytes(StandardCharsets.UTF_8), endpointId, connectionCallback)
            .addOnSuccessListener(v -> {
                JSObject ret = new JSObject();
                ret.put("requested", true);
                ret.put("endpointId", endpointId);
                call.resolve(ret);
            })
            .addOnFailureListener(e -> call.reject("Nearby connect failed: " + e.getMessage()));
    }

    @PluginMethod
    public void send(PluginCall call) {
        String endpointId = call.getString("endpointId");
        String text = call.getString("text");
        if (endpointId == null || endpointId.isEmpty() || text == null) {
            call.reject("endpointId and text are required");
            return;
        }
        if (client == null) {
            call.reject("Nearby is not started");
            return;
        }
        client.sendPayload(endpointId, Payload.fromBytes(text.getBytes(StandardCharsets.UTF_8)))
            .addOnSuccessListener(v -> {
                JSObject ret = new JSObject();
                ret.put("sent", true);
                ret.put("endpointId", endpointId);
                call.resolve(ret);
            })
            .addOnFailureListener(e -> call.reject("Nearby send failed: " + e.getMessage()));
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (client != null) {
            client.stopAdvertising();
            client.stopDiscovery();
            client.stopAllEndpoints();
        }
        endpointHandles.clear();
        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }
}
