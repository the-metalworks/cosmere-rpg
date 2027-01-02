// Common
import { CommonChatMessageDataModel } from './common';

import type { DataSchema } from '../types';
import type { EmptyObject } from '@system/types/utils';

const SCHEMA = () => ({
    item: new foundry.data.fields.DocumentUUIDField(),
});

export type ItemSubjectChatMessageDataSchema = DataSchema<typeof SCHEMA>;

export class ItemSubjectChatMessageDataModel<
    const TSchema extends foundry.data.fields.DataSchema = EmptyObject,
> extends CommonChatMessageDataModel<
    TSchema & ItemSubjectChatMessageDataSchema
> {
    static defineSchema() {
        return foundry.utils.mergeObject(super.defineSchema(), SCHEMA());
    }
}
