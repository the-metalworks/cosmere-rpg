import { ItemType, OnExpiryAction } from '@system/types/cosmere';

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

export class EffectDurationComponent extends HandlebarsApplicationComponent<
    // TODO: resolve typing issues
    //@ts-expect-error Workaround for foundry-vtt-types issues
    typeof BaseActiveEffectConfig
> {
    static TEMPLATE = `systems/${SYSTEM_ID}/templates/${TEMPLATES.ACTIVE_EFFECT_DURATION}`;

    /**
     * NOTE: Unbound methods is the standard for defining actions and forms
     * within ApplicationV2
     */

    static readonly ACTIONS = {};

    /* --- Accessors --- */

    public get effect(): CosmereActiveEffect {
        return this.application.effect;
    }

    /* --- Actions --- */

    /* --- Context --- */
    _prepareStartContext() {
        const effect = this.effect;
        const start = effect._source.start;
        if (!start) return null;
        const time = game.time.calendar.format(
            game.time.worldTime - start.time,
            'ago',
        );
        const combat = effect.start?.combat ?? null;
        const combatant = combat?.combatants.get(start.combatant!) ?? null;
        const combatantName = combatant?.visible ? combatant.name : '???';
        const combatantInitiative =
            combatant?.visible === false
                ? '???'
                : typeof combatant?.initiative === 'number'
                  ? combatant.initiative
                  : _loc('EFFECT.START.NoInitiative');
        return {
            ...start,
            time,
            combat,
            combatant,
            combatantName,
            combatantInitiative,
        };
    }

    public async _prepareContext(
        params: never,
        context: BaseActiveEffectRenderContext,
    ) {
        const groups = {
            time: _loc('EFFECT.DURATION.UNITS.GROUPS.time'),
            combat: _loc('EFFECT.DURATION.UNITS.GROUPS.combat'),
        };
        return Promise.resolve({
            ...context,
            start: this._prepareStartContext(),
            hasDuration: typeof context.source.duration.value === 'number',
            durationRemaining: context.effect.duration.remaining,
            currentDurationUnitLabel: _loc(
                `EFFECT.DURATION.UNITS.${context.effect.duration.units}`,
            ),
            durationUnits: CONST.ACTIVE_EFFECT_DURATION_UNITS.map((value) => ({
                value,
                label: _loc(`EFFECT.DURATION.UNITS.${value}`),
                group: CONST.ACTIVE_EFFECT_TIME_DURATION_UNITS.includes(value)
                    ? groups.time
                    : groups.combat,
            })),
            expiryEvents: Object.entries(ActiveEffect.EXPIRY_EVENTS)
                .map(([value, label]) => ({ value, label: _loc(label!) }))
                .sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang))
                .reduce((events, { value, label }) => {
                    events[value] = label;
                    return events;
                }, {}),
            onExpiryActions: [OnExpiryAction.Disable, OnExpiryAction.Delete]
                .map((value) => ({
                    value,
                    label: _loc(`COSMERE.Effect.OnExpiryAction.${value}`),
                }))
                .reduce((actions, { value, label }) => {
                    actions[value] = label;
                    return actions;
                }, {}),
        });
    }
}

EffectDurationComponent.register('app-effect-duration');
