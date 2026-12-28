import { ActiveEffectDataModel } from './active-effect';

export const config = {
    base: ActiveEffectDataModel,
};

export * from './active-effect';

declare module '@league-of-foundry-developers/foundry-vtt-types/configuration' {
    interface DataModelConfig {
        ActiveEffect: typeof config;
    }
}
