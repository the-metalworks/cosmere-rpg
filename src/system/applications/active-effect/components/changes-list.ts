import { ItemType } from '@system/types/cosmere';

// Documents
import { CosmereActiveEffect } from '@system/documents';

// Component imports
import { HandlebarsApplicationComponent } from '@system/applications/component-system';
import {
    BaseActiveEffectConfig,
    BaseActiveEffectRenderContext,
} from '../active-effect-config';

// Constants
import { SYSTEM_ID } from '@src/system/constants';
import { TEMPLATES } from '@src/system/utils/templates';

export class EffectChangesListComponent extends HandlebarsApplicationComponent<
    // TODO: resolve typing issues
    //@ts-expect-error Workaround for foundry-vtt-types issues
    typeof BaseActiveEffectConfig
> {
    static TEMPLATE = `systems/${SYSTEM_ID}/templates/${TEMPLATES.ACTIVE_EFFECT_CHANGES_LIST}`;

    /**
     * NOTE: Unbound methods is the standard for defining actions and forms
     * within ApplicationV2
     */
    /* eslint-disable @typescript-eslint/unbound-method */
    static readonly ACTIONS = {
        'add-change': this.onAddChange,
        'delete-change': this.onDeleteChange,
    };
    /* eslint-enable @typescript-eslint/unbound-method */

    /* --- Accessors --- */

    public get effect(): CosmereActiveEffect {
        return this.application.effect;
    }

    /* --- Actions --- */

    private static async onAddChange(this: EffectChangesListComponent) {
        const newChanges = this.effect.system.changes;
        newChanges.push({
            key: '',
            value: '',
            type: 'add',
            phase: 'initial',
            priority: undefined,
        });
        await this.effect.update({
            system: {
                changes: newChanges,
            },
        });

        void this.render();
    }

    private static async onDeleteChange(
        this: EffectChangesListComponent,
        event: Event,
    ) {
        const changes = this.effect.system.changes;
        const row = $(event.target ?? event.currentTarget!).closest('li');
        const index = Number(row.data('index')) || 0;
        changes.splice(index, 1);
        await this.effect.update({
            system: {
                changes,
            },
        });

        void this.render();
    }

    /* --- Context --- */

    private _prepareChangeContext(
        contextIn: ActiveEffectConfig.RenderChangeContext,
    ) {
        const { change, index } = contextIn;
        if ('value' in change && typeof change.value !== 'string')
            change.value = JSON.stringify(change.value);
        Object.assign(
            change,
            ['key', 'type', 'value', 'phase', 'priority'].reduce(
                (paths, fieldName) => {
                    if (fieldName in change)
                        paths[`${fieldName}Path`] =
                            `system.changes.${index}.${fieldName}`;
                    return paths;
                },
                {},
            ),
        );
        const changeType = ActiveEffect.CHANGE_TYPES[change.type];
        contextIn.changeType = changeType;
        return contextIn;
    }

    public _prepareContext(
        params: never,
        context: BaseActiveEffectRenderContext,
    ) {
        const fields = this.effect.system.schema.fields.changes.element.fields;
        const changeTypes = Object.entries(ActiveEffect.CHANGE_TYPES)
            .map(([type, { label }]) => ({ type, label: _loc(label) }))
            .sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang))
            .reduce((types, { type, label }) => {
                types[type] = label;
                return types;
            }, {});

        const changeContexts = this.effect.system.changes.map(
            (change, index) => {
                const defaultPriority =
                    ActiveEffect.CHANGE_TYPES[change.type]?.defaultPriority ??
                    0;
                return this._prepareChangeContext({
                    change,
                    index,
                    fields,
                    defaultPriority,
                    changeTypes,
                });
            },
        );

        return Promise.resolve({
            ...context,
            changes: changeContexts,
            fields,
        });
    }
}

EffectChangesListComponent.register('app-effect-changes-list');
