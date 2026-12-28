import { EmbedConfigMixin } from './mixin';

globalThis.Item = EmbedConfigMixin(Item);

globalThis.ActiveEffect = EmbedConfigMixin(ActiveEffect);

foundry.documents = {
    ...foundry.documents,
    Item: globalThis.Item,
    ActiveEffect: globalThis.ActiveEffect,
};

foundry.utils.setProperty(CONFIG, 'Item.documentClass', globalThis.Item);
foundry.utils.setProperty(
    CONFIG,
    'ActiveEffect.documentClass',
    globalThis.ActiveEffect,
);
