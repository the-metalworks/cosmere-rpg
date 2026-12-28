import { DataSchema } from '../types';

const SCHEMA = () => ({
    ...foundry.data.ActiveEffectTypeDataModel.defineSchema(),
    isStackable: new foundry.data.fields.BooleanField({
        required: true,
        initial: false,
    }),
    stacks: new foundry.data.fields.NumberField({
        required: false,
        nullable: true,
        min: 0,
    }),
});

export type ActiveEffectDataSchema = DataSchema<typeof SCHEMA>;

export class ActiveEffectDataModel extends foundry.data
    .ActiveEffectTypeDataModel<ActiveEffectDataSchema> {
    static defineSchema() {
        return SCHEMA();
    }
}
