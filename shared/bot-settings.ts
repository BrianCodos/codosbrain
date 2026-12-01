export interface BotParameters {
  name: string;
  chatId: string;
  userId: string;
  timeZone: string;
  version: number;
}
export interface BotStatus extends BotParameters {
  hasToken: boolean;
  configured: boolean;
  verifiedAt: string;
  username: string;
  botId: string;
  receiving: boolean;
  receiverEnabled?:boolean;
  lastPollAt?:string;
  lastReceivedAt?:string;
  lastSentAt?:string;
  channelError?:string;
  channelVersion?:number;
}
export const defaultBotParameters: BotParameters = {
  name: 'CodosBrain', chatId: '', userId: '', timeZone: 'America/Bogota', version: 0,
};
