import { ChatMessageType } from '@system/types/cosmere';

import { CommonChatMessageDataModel } from './common';
import { RollChatMessageDataModel } from './roll';
import { DamageNotificationDataModel } from './damage-notification';

export const config = {
    [ChatMessageType.Base]: CommonChatMessageDataModel,
    [ChatMessageType.Roll]: RollChatMessageDataModel,
    [ChatMessageType.DamageNotification]: DamageNotificationDataModel,
};

declare module '@league-of-foundry-developers/foundry-vtt-types/configuration' {
    interface DataModelConfig {
        ChatMessage: {
            [ChatMessageType.Base]: typeof CommonChatMessageDataModel;
            [ChatMessageType.Roll]: typeof RollChatMessageDataModel;
            [ChatMessageType.DamageNotification]: typeof DamageNotificationDataModel;
        };
    }
}
