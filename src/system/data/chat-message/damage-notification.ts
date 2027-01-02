// Common
import { CommonChatMessageDataModel } from './common';

import type { DataSchema } from '../types';

const SCHEMA = () => ({
    undone: new foundry.data.fields.BooleanField({
        required: true,
        nullable: false,
        initial: false,
    }),
});

export type DamageNotificationDataSchema = DataSchema<typeof SCHEMA>;

export class DamageNotificationDataModel extends CommonChatMessageDataModel<DamageNotificationDataSchema> {
    static defineSchema() {
        return foundry.utils.mergeObject(super.defineSchema(), SCHEMA());
    }
}
