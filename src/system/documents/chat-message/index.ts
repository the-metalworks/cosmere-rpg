import { ChatMessageType } from '@system/types/cosmere';

import { BaseCosmereChatMessage } from './base';
import { CosmereRollChatMessage } from './roll';
import { DamageNotificationChatMessage } from './damage-notification';

const TYPE_DOCUMENT_CLASS_MAP = {
    [ChatMessageType.Base]: BaseCosmereChatMessage,
    [ChatMessageType.Roll]: CosmereRollChatMessage,
    [ChatMessageType.DamageNotification]: DamageNotificationChatMessage,
} as const;

export const CosmereChatMessage = new Proxy(BaseCosmereChatMessage, {
    construct(_, args) {
        const data = args[0] as ChatMessage.CreateData;
        const type = data?.type ?? ChatMessageType.Base;
        const documentCls =
            type in TYPE_DOCUMENT_CLASS_MAP
                ? TYPE_DOCUMENT_CLASS_MAP[type as ChatMessageType]
                : BaseCosmereChatMessage;

        return new documentCls(...args);
    },
});
export type CosmereChatMessage = typeof BaseCosmereChatMessage;

export { CosmereRollChatMessage } from './roll';
export { DamageNotificationChatMessage } from './damage-notification';
