import { registerPlugin } from '@capacitor/core';
export interface NearbyChatPlugin {
  start(options: { handle: string }): Promise<{ started: boolean; handle: string }>;
  connect(options: { endpointId: string }): Promise<{ requested: boolean; endpointId: string }>;
  send(options: { endpointId: string; text: string }): Promise<{ sent: boolean; endpointId: string }>;
  stop(): Promise<{ stopped: boolean }>;
}
const NearbyChat = registerPlugin<NearbyChatPlugin>('NearbyChat');
export default NearbyChat;
export { NearbyChat };
