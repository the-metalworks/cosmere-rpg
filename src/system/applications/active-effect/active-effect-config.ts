import { CosmereActiveEffect } from '@system/documents';
import {
    DeepPartial,
    AnyObject,
    NONE,
    AnyMutableObject,
    NumberRange,
} from '@system/types/utils';
import { renderSystemTemplate, TEMPLATES } from '@src/system/utils/templates';

// Utils
import AppUtils from '@system/applications/utils';

// Mixins
import { ComponentHandlebarsApplicationMixin } from '@system/applications/component-system';
import {
    TabsApplicationMixin,
    DragDropApplicationMixin,
    TabApplicationRenderOptions,
} from '@system/applications/mixins';
import { DescriptionItemData } from '@src/system/data/item/mixins/description';
import { SYSTEM_ID } from '@src/system/constants';

const { ActiveEffectConfig } = foundry.applications.sheets;

export interface BaseActiveEffectRenderContext
    extends ActiveEffectConfig.RenderContext {
    effect: CosmereActiveEffect;
}

export type BaseItemSheetRenderOptions = TabApplicationRenderOptions;

export class BaseActiveEffectConfig extends DragDropApplicationMixin(
    TabsApplicationMixin(
        ComponentHandlebarsApplicationMixin(ActiveEffectConfig),
    ),
) {
    /**
     * NOTE: Unbound methods is the standard for defining actions and forms
     * within ApplicationV2
     */
    /* eslint-disable @typescript-eslint/unbound-method */
    static DEFAULT_OPTIONS = {
        form: {
            handler: this.onFormEvent,
            submitOnChange: true,
        },
        actions: {},
        dragDrop: [
            {
                dragSelector: '[data-drag]',
                dropSelector: '*',
            },
        ],
    } as foundry.applications.api.ApplicationV2.DefaultOptions;
    /* eslint-enable @typescript-eslint/unbound-method */

    static TABS = foundry.utils.mergeObject(
        foundry.utils.deepClone(super.TABS),
        {
            details: {
                label: 'COSMERE.Item.Sheet.Tabs.Details',
                icon: '<i class="fa-solid fa-book"></i>',
            },
            duration: {
                label: 'COSMERE.Item.Sheet.Tabs.Duration',
                icon: '<i class="fa-solid fa-clock"></i>',
            },
            changes: {
                label: 'COSMERE.Item.Sheet.Tabs.Changes',
                icon: '<i class="fa-solid fa-gears"></i>',
            },
            events: {
                label: 'COSMERE.Item.Sheet.Tabs.Events',
                icon: '<i class="fa-solid fa-eject"></i>',
            },
            actions: {
                label: 'COSMERE.Item.Sheet.Tabs.Actions',
                icon: '<i class="cosmere-icon">3</i>',
            },
        },
    );

    static PARTS = foundry.utils.mergeObject(
        foundry.utils.deepClone(super.PARTS),
        {
            content: {
                template: `${TEMPLATES.DIRECTORY}${TEMPLATES.ACTIVE_EFFECT_BASE_CONTENT}`,
                scrollable: ['.scroll-container'],
            },
        },
    );

    protected updatingDescription = false;
    protected proseDescName = '';
    protected proseDescHtml = '';
    protected expanded = false;

    get effect(): CosmereActiveEffect {
        return this.document as CosmereActiveEffect;
    }

    /* --- Form --- */

    protected static async onFormEvent(
        this: BaseActiveEffectConfig,
        event: Event,
        form: HTMLFormElement,
        formData: FormDataExtended,
    ) {
        if (event instanceof SubmitEvent) return;

        if (!('name' in event.target!)) return;

        // Update the document
        await this.effect.update(formData.object);
    }

    protected async _renderFrame(
        options: Partial<foundry.applications.api.ApplicationV2.RenderOptions>,
    ): Promise<HTMLElement> {
        const frame = await super._renderFrame(options);

        const corners = await renderSystemTemplate(
            TEMPLATES.GENERAL_SHEET_CORNERS,
            {},
        );

        $(frame).prepend(corners);

        const banners = await renderSystemTemplate(
            TEMPLATES.GENERAL_SHEET_BACKGROUND,
            {},
        );
        $(frame).prepend(banners);

        return frame;
    }

    /* --- Context --- */

    public async _prepareContext(
        options: DeepPartial<foundry.applications.api.ApplicationV2.RenderOptions>,
    ) {
        return {
            ...(await super._prepareContext(options)),
            effect: this.effect,
            systemFields: this.effect.system.schema
                .fields as foundry.data.fields.DataSchema,

            // Details
            isActorEffect: this.effect.parent?.documentName === 'Actor',
            isItemEffect: this.effect.parent?.documentName === 'Item',
            statuses: Object.values(CONFIG.statusEffects).map((s) => ({
                value: s.id,
                label: _loc(s.name),
            })),
            showIconOptions: Object.entries(CONST.ACTIVE_EFFECT_SHOW_ICON)
                .map(([k, value]) => ({
                    value,
                    label: _loc(`EFFECT.SHOW_ICON.${k.toLowerCase()}`),
                }))
                .reverse(),

            // Duration
            // start: await this._prepareStartContext(),
            // hasDuration: typeof context.source.duration.value === "number",
            // groups: {
            //     time: _loc("EFFECT.DURATION.UNITS.GROUPS.time"),
            //     combat: _loc("EFFECT.DURATION.UNITS.GROUPS.combat")
            // },
            // durationUnits = DURATION_UNITS.map(
            // value => ({
            //     value,
            //     label: _loc(`EFFECT.DURATION.UNITS.${value}`),
            //     group: TIME_DURATION_UNITS.includes(value) ? groups.time : groups.combat
            // })
            // );
            // partContext.expiryEvents = Object.entries(ActiveEffect.EXPIRY_EVENTS)
            // .map(([value, label]) => ({value, label: _loc(label)}))
            // .sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang))
            // .reduce((events, {value, label}) => {
            //     events[value] = label;
            //     return events;
            // }, {});

            // Changes
            // fields: this.effect.system.schema.fields.changes.element.fields,
            // changeTypes: Object.entries(ActiveEffect.CHANGE_TYPES)
            //     .map(([type, {label}]) => ({type, label: _loc(label)}))
            //     .sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang))
            //     .reduce((types, {type, label}) => {
            //         types[type] = label;
            //         return types;
            //     }, {}),
            // changes: await Promise.all(foundry.utils.deepClone(context.source.changes).map((change, index) => {
            //         const defaultPriority = ActiveEffect.CHANGE_TYPES[change.type]?.defaultPriority ?? 0;
            //         return this._renderChange({change, index, fields, defaultPriority, changeTypes});
            //     })),
        };
    }

    /* --- Drag drop --- */

    protected override _canDragStart(): boolean {
        return this.isEditable;
    }

    protected override _canDragDrop(): boolean {
        return this.isEditable;
    }

    protected override _onDragStart(event: DragEvent) {
        // Get dragged item
        const itemUuid = AppUtils.getItemUuidFromEvent(event);
        if (!itemUuid) return;

        const eventItem = this.effect.getEmbeddedItemFromUuid(itemUuid);
        if (!eventItem) return;

        const dragData = {
            type: 'Item',
            uuid: itemUuid,
        };

        // Set data transfer
        event.dataTransfer!.setData('text/plain', JSON.stringify(dragData));
        event.dataTransfer!.setData('document/item', ''); // Mark the type
    }

    protected override async _onDrop(event: DragEvent) {
        const data =
            foundry.applications.ux.TextEditor.implementation.getDragEventData(
                event,
            ) as {
                type: foundry.abstract.Document.Type;
                uuid: string;
            };

        // Ensure document type can be embedded on item
        if (!(data.type in ActiveEffect.implementation.metadata.embedded))
            return;

        const document = await fromUuid(data.uuid);
        if (!document) return;

        if (document.parent === this.effect) return;

        void this.effect.createEmbeddedDocuments(
            data.type as Item.Embedded.Name,
            [
                document.toObject() as foundry.abstract.Document.CreateDataForName<Item.Embedded.Name>,
            ],
        );
    }

    /* --- Lifecycle --- */

    protected async _onRender(context: AnyObject, options: AnyObject) {
        await super._onRender(context, options);

        $(this.element)
            .find('.collapsible .header')
            .on('click', (event) => this.onClickCollapsible(event));
    }

    /* --- Event handlers --- */

    private onClickCollapsible(event: JQuery.ClickEvent) {
        const target = event.currentTarget as HTMLElement;
        target?.parentElement?.classList.toggle('expanded');
    }

    /* --- Helpers --- */

    /**
     * Helper to update the prose mirror edit state
     */
    private async saveDescription() {
        // Switches back from prose mirror
        this.updatingDescription = false;
        await this.render(true);
    }
}
