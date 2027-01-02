import { ItemSubjectChatMessageDataModel } from './item-subject';

import type { DataSchema } from '../types';

const TargetDescriptorSchema = {
    uuid: new foundry.data.fields.DocumentUUIDField({
        required: true,
        nullable: false,
    }),
    name: new foundry.data.fields.StringField({
        required: true,
    }),
    img: new foundry.data.fields.StringField({
        required: true,
    }),
    def: new foundry.data.fields.SchemaField({
        phy: new foundry.data.fields.NumberField({
            required: true,
            min: 0,
        }),
        cog: new foundry.data.fields.NumberField({
            required: true,
            min: 0,
        }),
        spi: new foundry.data.fields.NumberField({
            required: true,
            min: 0,
        }),
    }),
};

export type TargetDescriptor = foundry.data.fields.SchemaField.InitializedData<
    typeof TargetDescriptorSchema
>;

const SCHEMA = () => ({
    targets: new foundry.data.fields.ArrayField(
        new foundry.data.fields.SchemaField(TargetDescriptorSchema),
        {
            required: true,
            nullable: false,
        },
    ),
});

export type RollChatMessageDataSchema = DataSchema<typeof SCHEMA>;

export class RollChatMessageDataModel extends ItemSubjectChatMessageDataModel<RollChatMessageDataSchema> {
    static defineSchema() {
        return foundry.utils.mergeObject(super.defineSchema(), SCHEMA());
    }
}
