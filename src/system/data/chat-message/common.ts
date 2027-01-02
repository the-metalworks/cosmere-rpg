import type { DataSchema } from '../types';

import type { EmptyObject } from '@system/types/utils';

const SCHEMA = () => ({
    description: new foundry.data.fields.HTMLField({
        required: false,
        nullable: false,
    }),
});

export type CommonChatMessageDataSchema = DataSchema<typeof SCHEMA>;

export abstract class CommonChatMessageDataModel<
    const TSchema extends foundry.data.fields.DataSchema = EmptyObject,
> extends foundry.abstract.TypeDataModel<
    TSchema & CommonChatMessageDataSchema,
    ChatMessage
> {
    static defineSchema(): CommonChatMessageDataSchema {
        return SCHEMA();
    }
}
