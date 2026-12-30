import { ActionItem, CosmereActor, CosmereItem } from '@system/documents';

import { ItemType, OnExpiryAction, Status } from '@system/types/cosmere';

// Utils
import { tryApplyRollData } from '@system/utils/changes';
import { SYSTEM_ID } from '../constants';

export class CosmereActiveEffect<
    out SubType extends ActiveEffect.SubType = ActiveEffect.SubType,
> extends ActiveEffect<SubType> {
    static metadata = Object.freeze(
        foundry.utils.mergeObject(
            super.metadata,
            {
                embeddedConfig: {
                    base: {
                        Item: {
                            // Allow actions to be embedded in ActiveEffects by default, but disallow all other item types
                            base: false,
                            action: true,
                        },
                    },
                },
            },
            { inplace: false },
        ),
    );

    declare items: foundry.abstract.EmbeddedCollection<ActionItem, this>;

    /* --- Accessors --- */

    /**
     * The number of stacked instances of this effect. Used for stackable effects.
     * Shorthand for `system.stacks`.
     */
    public get stacks() {
        return this.system.stacks ?? 1;
    }

    /**
     * Whether this effect is a system defined status effect.
     */
    public get isStatusEffect() {
        return (
            this.statuses.size === 1 &&
            this.id!.startsWith(`cond${this.statuses.first()}`)
        );
    }

    /**
     * Whether this effect is a system defined condition.
     * This is an alias for `isStatusEffect`.
     */
    public get isCondition() {
        return this.isStatusEffect;
    }

    /**
     * Whether this effect is stackable.
     * Shorthand for `system.isStackable`.
     */
    public get isStackable() {
        return this.system.isStackable;
    }

    /**
     * Whether this effect is in an effects container item.
     */
    public get isInContainer() {
        return this.parent!.type === ItemType.EffectsContainer;
    }

    public get hasActions(): boolean {
        return this.actions.length > 0;
    }

    /**
     * Whether or not this item has actions that are currently visible on the character sheet.
     */
    public get hasVisibleActions(): boolean {
        return this.visibleActions.length > 0;
    }

    public get visibleActions(): readonly ActionItem[] {
        return this.actions.filter((action) => action.isActionVisible);
    }

    public get actions(): readonly ActionItem[] {
        return this.items.filter((item) => item.isAction());
    }

    public get defaultAction(): ActionItem | null {
        return this.actions.at(0) ?? null;
    }

    public get allEmbeddedItems(): readonly CosmereItem[] {
        if (this.items) {
            return Array.from(this.items).flatMap((item) => [
                item,
                ...item.allEmbeddedItems,
            ]);
        } else return [];
    }

    /** Returns an embedded item found in this item if it exists.
     *
     * @param uuid The UUID of the embedded item you want to get.
     * @returns A {@link CosmereItem} or null if no document could be found.
     */
    public getEmbeddedItemFromUuid(uuid: string): CosmereItem | null {
        const parsedUuid = foundry.utils.parseUuid(uuid);
        if (!parsedUuid) {
            console.warn(`UUID "${uuid}" could not be parsed`);
            return null;
        }

        if (parsedUuid.primaryId !== this.id) {
            console.warn(`UUID "${uuid}" does not belong to "${this.name}"`);
            return null;
        }

        if (parsedUuid.type !== 'Item') {
            console.warn(`UUID "${uuid}" is not an Item`);
            return null;
        }

        const item = this.allEmbeddedItems.find(
            (item) => item.id === parsedUuid.id,
        );

        if (!item) {
            console.warn(
                `"${this.name}" does not contain an embedded item with ID "${parsedUuid.id}"`,
            );
            return null;
        }

        return item;
    }

    /* --- Lifecylce --- */

    public override async _preCreate(
        data: ActiveEffect.CreateData,
        options: ActiveEffect.Database.PreCreateOptions,
        user: User.Stored,
    ): Promise<boolean | void> {
        if ((await super._preCreate(data, options, user)) === false)
            return false;

        if (this.isCondition && this.isStackable && this.stacks >= 1) {
            const config =
                CONFIG.COSMERE.statuses[this.statuses.first() as Status];

            this.updateSource({
                name: `${game.i18n.localize(config.label)} [${
                    config.stacksDisplayTransform
                        ? config.stacksDisplayTransform(this.stacks)
                        : this.stacks
                }]`,
            });
        }
    }

    public override async _preUpdate(
        data: ActiveEffect.UpdateData,
        options: ActiveEffect.Database.PreUpdateOptions,
        user: User.Stored,
    ): Promise<boolean | void> {
        if (
            foundry.utils.hasProperty(data, 'system.stacks') &&
            this.isCondition &&
            this.isStackable
        ) {
            const stacks = foundry.utils.getProperty(
                data,
                'system.stacks',
            ) as number;
            const config =
                CONFIG.COSMERE.statuses[this.statuses.first() as Status];

            data.name = `${game.i18n.localize(config.label)} [${
                config.stacksDisplayTransform
                    ? config.stacksDisplayTransform(stacks)
                    : stacks
            }]`;
        }

        // Handle effect expiration
        if (data.duration?.expired) {
            data.disabled = true;
            if (this.system.onExpiryAction === OnExpiryAction.Delete) {
                data = foundry.utils.mergeObject(data, {
                    flags: {
                        [SYSTEM_ID]: {
                            deleteAfterNextUpdate: true,
                        },
                    },
                });
                /* TODO: ActiveEffectRegistry tries to update documents en-masse in a way that isn't
                 * currently working with system embedded documents, so this disable doesn't work.
                 */
            }
        }

        // If this update is enabling the effect, set the start data now, so an effect's start data always is updated by enabling
        if (data.disabled === false) {
            data.start = CosmereActiveEffect.getEffectStart();
        }

        // If this update is disabling the effect, null the start data, since this effect hasn't been started
        if (data.disabled === true) {
            data.start = null;
        }

        return await super._preUpdate(data, options, user);
    }

    public override _onUpdate(
        changed: ActiveEffect.UpdateData,
        options: ActiveEffect.Database.OnUpdateOperation,
        userId: string,
    ) {
        super._onUpdate(changed, options, userId);

        if (
            foundry.utils.hasProperty(changed, 'system.stacks') &&
            this.isCondition &&
            this.isStackable
        ) {
            this._displayScrollingStatus(this.active);
        }

        // If the effect is expired and marked for deletion, delete it
        if (
            game.user.isActiveGM &&
            changed.duration?.expired &&
            this.getFlag(SYSTEM_ID, 'deleteAfterNextUpdate')
        ) {
            void this.delete();
            /* TODO: ActiveEffectRegistry tries to update documents en-masse in a way that isn't
             * currently working with system embedded documents, so this disable doesn't work.
             */
        }
    }

    public static override applyChange(
        targetDoc: ActiveEffect.ChangeTarget,
        change: ActiveEffect.ChangeData,
        options?: ActiveEffect.ApplyChangeOptions,
    ) {
        let newChange = change;
        const effect = change.effect;
        //If the target has rolldata, try applying effect to roll data
        if (
            'getRollData' in targetDoc &&
            typeof targetDoc.getRollData === 'function'
        ) {
            newChange = tryApplyRollData(targetDoc, change);
        }
        if (effect?.isStackable) {
            newChange.value = `( ${newChange.value as string} ) * ${effect.stacks}`;
        }
        return super.applyChange(targetDoc, newChange, options);
    }

    public override apply(
        actor: CosmereActor,
        change: ActiveEffect.ChangeData,
    ) {
        // Update the change
        const newChange = tryApplyRollData(actor, change);

        if (this.isStackable) {
            newChange.value = `( ${newChange.value} ) * ${this.stacks}`;
        }

        // Execute the standard ActiveEffect application logic
        return super.apply(actor, newChange);
    }
}

declare module '@league-of-foundry-developers/foundry-vtt-types/configuration' {
    interface DocumentClassConfig {
        ActiveEffect: typeof CosmereActiveEffect;
    }

    interface ConfiguredActiveEffect<SubType extends ActiveEffect.SubType> {
        document: CosmereActiveEffect<SubType>;
    }

    interface FlagConfig {
        ActiveEffect: {
            [SYSTEM_ID]: {
                deleteAfterNextUpdate: boolean;
            };
        };
    }
}
