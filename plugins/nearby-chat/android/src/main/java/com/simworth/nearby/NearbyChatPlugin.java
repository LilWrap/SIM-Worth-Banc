package com.simworth.nearby;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.PluginMethod;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.*;
import java.util.*;
import org.json.*;

@CapacitorPlugin(name = "NearbyChat")
public class NearbyChatPlugin extends Plugin {
  private ConnectionsClient client;
  private String myHandle = "user";
  private String myEndpoint = "";
  private Map<String,String> endpoints = new HashMap<>();
  private PayloadCallback payloadCallback = new PayloadCallback(){
    @Override public void onPayloadReceived(String id, Payload p){
      if(p.getType()==Payload.Type.BYTES){
        String msg = new String(p.asBytes());
        JSObject ret = new JSObject();
        ret.put("fromEndpoint", id);
        ret.put("fromHandle", endpoints.getOrDefault(id,"unknown"));
        ret.put("text", msg);
        notifyListeners("onMessage", ret);
      }
    }
    @Override public void onPayloadTransferUpdate(String id, PayloadTransferUpdate u){}
  };
  private ConnectionLifecycleCallback connCallback = new ConnectionLifecycleCallback(){
    @Override public void onConnectionInitiated(String id, ConnectionInfo info){
      endpoints.put(id, info.getEndpointName());
      Nearby.getConnectionsClient(getContext()).acceptConnection(id, payloadCallback);
      JSObject ret = new JSObject(); ret.put("endpointId", id); ret.put("handle", info.getEndpointName());
      notifyListeners("onPeerFound", ret);
    }
    @Override public void onConnectionResult(String id, ConnectionResolution res){
      if(res.getStatus().isSuccess()){
        JSObject ret = new JSObject(); ret.put("endpointId", id); ret.put("handle", endpoints.getOrDefault(id,""));
        notifyListeners("onConnected", ret);
      }
    }
    @Override public void onDisconnected(String id){ endpoints.remove(id); }
  };
  private EndpointDiscoveryCallback discCallback = new EndpointDiscoveryCallback(){
    @Override public void onEndpointFound(String id, DiscoveredEndpointInfo info){
      endpoints.put(id, info.getEndpointName());
      JSObject ret = new JSObject(); ret.put("endpointId", id); ret.put("handle", info.getEndpointName());
      notifyListeners("onPeerFound", ret);
    }
    @Override public void onEndpointLost(String id){ endpoints.remove(id); }
  };

  @PluginMethod public void start(PluginCall call){
    myHandle = call.getString("handle","user");
    client = Nearby.getConnectionsClient(getContext());
    AdvertisingOptions adv = new AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).build();
    client.startAdvertising(myHandle, "com.simworth.nearby", connCallback, adv);
    DiscoveryOptions disc = new DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).build();
    client.startDiscovery("com.simworth.nearby", discCallback, disc);
    call.resolve();
  }
  @PluginMethod public void stop(PluginCall call){
    if(client!=null){ client.stopAllEndpoints(); client.stopAdvertising(); client.stopDiscovery(); }
    call.resolve();
  }
  @PluginMethod public void connect(PluginCall call){
    String id = call.getString("endpointId");
    client.requestConnection(myHandle, id, connCallback);
    call.resolve();
  }
  @PluginMethod public void send(PluginCall call){
    String id = call.getString("endpointId");
    String text = call.getString("text","");
    client.sendPayload(id, Payload.fromBytes(text.getBytes()));
    call.resolve();
  }
}
