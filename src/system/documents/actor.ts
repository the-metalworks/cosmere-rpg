import {
    Skill,
    Attribute,
    ActorType,
    Status,
    ItemType,
    ExpertiseType,
    DamageType,
    Resource,
    InjuryType,
    RestType,
    ImmunityType,
    Size,
    AttributeGroup,
    ChatMessageType,
} from '@system/types/cosmere';
import { TalentTree } from '@system/types/item';
import {
    CosmereItem,
    AncestryItem,
    CultureItem,
    PathItem,
    TalentItem,
    GoalItem,
    PowerItem,
    TalentTreeItem,
    ActionItem,
    EffectsContainerItem,
    WeaponItem,
} from '@system/documents/item';
import { CosmereActiveEffect } from '@system/documents/active-effect';

import { getSystemSetting, SETTINGS } from '@system/settings';

import {
    CommonActorData,
    CommonActorDataModel,
    Expertise,
} from '@system/data/actor/common';
import { CharacterActorDataModel } from '@system/data/actor/character';
import { AdversaryActorDataModel } from '@system/data/actor/adversary';
import { PowerItemCreateData } from '@system/data/item';

import { Derived } from '@system/data/fields';

import {
    AdvantageMode,
    CosmereInjuryRoll,
    CosmereInjuryRollData,
    CosmerePlotRoll,
    CosmereRoll,
    CosmereRollData,
    CosmereRollOptions,
    CosmereSkillRoll,
    CosmereSkillRollData,
    CosmereSkillRollOptions,
    executeRolls,
} from '@system/dice';

import { AttributeScale } from '@system/types/config';
import { CosmereHooks } from '@system/types/hooks';

// Dialogs
import { ShortRestDialog } from '@system/applications/actor/dialogs/short-rest';

// Utils
import {
    determineConfigurationMode,
    getTargetDescriptors,
} from '../utils/generic';
import { EnricherData } from '../utils/enrichers';
import { characterMeetsTalentPrerequisites } from '@system/utils/talent-tree';
import { containsExpertise } from '@system/utils/actor';

// Constants
import { SYSTEM_ID } from '@system/constants';
import { HOOKS } from '@system/constants/hooks';
import { FLAGS } from '@system/utils/macros/talents/erudition';
import { renderSystemTemplate, TEMPLATES } from '@system/utils/templates';

export type CharacterActor = CosmereActor<ActorType.Character>;
export type AdversaryActor = CosmereActor<ActorType.Adversary>;

interface LongRestOptions {
    /**
     * Whether or not to display the rest dialog.
     * @default true
     */
    dialog?: boolean;
}

interface ShortRestOptions extends LongRestOptions {
    /**
     * The character whose Medicine modifier to add
     * to the recovery die roll.
     */
    tendedBy?: CharacterActor;
}

interface DamageInstance {
    amount: number;
    type?: DamageType;
}

interface ApplyDamageOptions {
    /**
     * Whether or not to display a chat message
     * @default true
     */
    chatMessage?: boolean;

    /**
     * The item, if any, from which the damage is originating
     */
    originatingItem?: CosmereItem;
}

// Constants
/**
 * Item types of which only a single instance can be
 * embedded in an actor.
 */
const SINGLETON_ITEM_TYPES = [ItemType.Ancestry];

abstract class _Actor<
    out SubType extends Actor.SubType,
> extends Actor<SubType> {
    declare system: Actor.SystemOfType<SubType>;

    declare items: foundry.abstract.EmbeddedCollection<
        CosmereItem,
        CosmereActor
    >;
}

export class CosmereActor<
    out SubType extends Actor.SubType = Actor.SubType,
> extends _Actor<SubType> {
    /* --- Statics --- */

    public static isInstance(
        document: foundry.abstract.Document.Any,
    ): document is CosmereActor {
        return document instanceof CosmereActor;
    }

    /* --- Accessors --- */

    public get conditions(): Set<Status> {
        return this.statuses as Set<Status>;
    }

    public get applicableEffects(): CosmereActiveEffect[] {
        const effects = new Array<CosmereActiveEffect>();
        for (const effect of this.allApplicableEffects()) {
            effects.push(effect);
        }
        return effects;
    }

    public get deflect(): number {
        return this.system.deflect.value;
    }

    public get actions(): readonly ActionItem[] {
        return Array.from(this.items).flatMap((item) =>
            item.isAction() ? [item] : item.actions,
        );
    }

    public get ancestry(): AncestryItem | undefined {
        return this.items.find((i) => i.isAncestry());
    }

    public get cultures(): CultureItem[] {
        return this.items.filter((i) => i.isCulture());
    }

    public get paths(): PathItem[] {
        return this.items.filter((i) => i.isPath());
    }

    public get goals(): GoalItem[] {
        return this.items.filter((i) => i.isGoal());
    }

    public get powers(): PowerItem[] {
        return this.items.filter((i) => i.isPower());
    }

    public get talents(): TalentItem[] {
        return this.items.filter((i) => i.isTalent());
    }

    public get effectsContainers(): EffectsContainerItem[] {
        return this.items.filter((i) => i.isEffectsContainer());
    }

    public get allItems(): CosmereItem[] {
        return Array.from(this.items).flatMap((item) => [
            item,
            ...item.allEmbeddedItems,
        ]);
    }

    public get skillLinkedItems(): CosmereItem[] {
        return this.items
            .filter(
                (item) =>
                    !item.isPath() && !item.isAncestry() && !item.isCulture(),
            )
            .filter(
                (item) =>
                    item.hasLinkedSkills() &&
                    item.system.linkedSkills.length > 0 &&
                    item.system.linkedSkills.some((skill) =>
                        this.unlockedSkills.includes(skill),
                    ),
            );
    }

    /**
     * List of all non-core (unlocked) skills of this actor.
     */
    public get unlockedSkills(): Skill[] {
        return Object.entries(this.system.skills)
            .filter(([, skill]) => skill.unlocked)
            .map(([skill]) => skill as Skill);
    }

    /**
     * A list of all non-core (unlocked) skills of this actor that
     * do not have an associated path.
     */
    public get orphanedSkills(): Skill[] {
        return this.unlockedSkills.filter(
            (skill) =>
                !this.items
                    .filter((item) => item.hasLinkedSkills())
                    .some((path) => path.system.linkedSkills.includes(skill)),
        );
    }

    /* --- Type Guards --- */

    public isCharacter(): this is CharacterActor {
        return this.type === ActorType.Character;
    }

    public isAdversary(): this is AdversaryActor {
        return this.type === ActorType.Adversary;
    }

    /* --- Lifecycle --- */

    public prepareEmbeddedDocuments() {
        /**
         * NOTE: This is a workaround for the fact that in base Foundry, the Actor invokes
         * the applyActiveEffects method during the prepareEmbeddedDocuments method, leaving
         * us unable to access derived values in ActiveEffects.
         */
        /* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

        // Grab the Base Actor class' prepareEmbeddedDocuments method
        const parentProto = Object.getPrototypeOf(Object.getPrototypeOf(this));
        const grandparentProto = Object.getPrototypeOf(parentProto);
        const greatGrandparentProto = Object.getPrototypeOf(grandparentProto);

        const f = greatGrandparentProto.prepareEmbeddedDocuments as () => void;

        /* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

        // Call the parent class' prepareEmbeddedDocuments method
        f.call(this);
    }

    public prepareDerivedData() {
        super.prepareDerivedData();
        this.applyActiveEffects();

        if (this.type !== 'base') this.system.prepareSecondaryDerivedData();
    }

    public override async _preCreate(
        data: Actor.CreateData,
        options: Actor.Database.PreCreateOptions,
        user: User,
    ): Promise<boolean | void> {
        if ((await super._preCreate(data, options, user)) === false)
            return false;

        // Configure prototype token settings
        const prototypeToken = {};

        if (this.isCharacter()) {
            foundry.utils.mergeObject(prototypeToken, {
                sight: {
                    enabled: true,
                },
                actorLink: true,
                disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY,
            });
        }

        // Configure default actor flags
        const flags = {
            [SYSTEM_ID]: {
                sheet: {
                    hideUnranked: true,
                },
            },
        };

        if (getSystemSetting(SETTINGS.AUTOMATION_TOKEN_FLAGS_BARS)) {
            // If no value is passed in for default bar viewing states, set to "hovered by owner"
            if (
                !foundry.utils.hasProperty(data, `prototypeToken.displayBars`)
            ) {
                foundry.utils.mergeObject(prototypeToken, {
                    displayBars: CONST.TOKEN_DISPLAY_MODES.OWNER_HOVER,
                });
            }

            // If no value is passed in for bars, set bars to default to settings values
            if (!foundry.utils.hasProperty(data, `prototypeToken.bar1`)) {
                foundry.utils.mergeObject(prototypeToken, {
                    bar1: {
                        attribute: getSystemSetting(
                            SETTINGS.TOKEN_DEFAULT_BAR_1_VAL,
                        ),
                    },
                });
            }
            if (!foundry.utils.hasProperty(data, `prototypeToken.bar2`)) {
                foundry.utils.mergeObject(prototypeToken, {
                    bar2: {
                        attribute: getSystemSetting(
                            SETTINGS.TOKEN_DEFAULT_BAR_2_VAL,
                        ),
                    },
                });
            }
        }

        if (getSystemSetting(SETTINGS.AUTOMATION_TOKEN_FLAGS_SIZE)) {
            // Size in grid spaces
            const prototypeTokenSize =
                CONFIG.COSMERE.sizes[this.system.size].tokenDimensions ?? 1;

            // If values are not passed in for token size, set token size from actor size
            if (!foundry.utils.hasProperty(data, `prototypeToken.width`)) {
                foundry.utils.mergeObject(prototypeToken, {
                    width: prototypeTokenSize,
                });
            }
            if (!foundry.utils.hasProperty(data, `prototypeToken.height`)) {
                foundry.utils.mergeObject(prototypeToken, {
                    height: prototypeTokenSize,
                });
            }

            foundry.utils.mergeObject(flags, {
                [SYSTEM_ID]: {
                    automation: {
                        token: {
                            size: true,
                        },
                    },
                },
            });
        }

        if (getSystemSetting(SETTINGS.AUTOMATION_TOKEN_FLAGS_SIGHT)) {
            // Senses changes
            const sensesData = this.system.senses;

            const affectedByObscuredSenses =
                sensesData?.obscuredAffected ?? true;
            foundry.utils.mergeObject(prototypeToken, {
                sight: {
                    range: affectedByObscuredSenses
                        ? sensesData.range?.value
                        : null,
                    visionMode: 'sense',
                },
            });

            foundry.utils.mergeObject(flags, {
                [SYSTEM_ID]: {
                    automation: {
                        token: {
                            vision: true,
                        },
                    },
                },
            });
        }

        this.updateSource({ prototypeToken, flags });
    }

    public override async createEmbeddedDocuments<
        EmbeddedName extends Actor.Embedded.Name,
    >(
        embeddedName: EmbeddedName,
        data:
            | foundry.abstract.Document.CreateDataForName<EmbeddedName>[]
            | undefined,
        operation?: foundry.abstract.Document.Database.CreateOperationForName<EmbeddedName>,
    ) {
        // Pre create actions
        if (
            this.preCreateEmbeddedDocuments(embeddedName, data, operation) ===
            false
        )
            return [];

        // Perform create
        const result = await super.createEmbeddedDocuments(
            embeddedName,
            data,
            operation,
        );

        // Post create actions
        this.postCreateEmbeddedDocuments(embeddedName, result);

        // Return result
        return result;
    }

    public override async modifyTokenAttribute(
        attribute: string,
        value: number,
        isDelta: boolean,
        isBar: boolean,
    ) {
        if (isBar) {
            // Get the attribute object
            const attr = foundry.utils.getProperty(this.system, attribute) as {
                value: number;
                max: Derived<number>;
            };
            const current = attr.value;
            const max = attr.max.value;
            const update = Math.clamp(
                isDelta ? current + value : value,
                0,
                max,
            );
            if (update === current) return this;

            // Set up updates
            const updates = {
                [`system.${attribute}.value`]: update,
            };

            // Allow a hook to override these changes
            const allowed = Hooks.call(
                'modifyTokenAttribute',
                { attribute, value, isDelta, isBar },
                updates,
            );
            return allowed !== false ? (await this.update(updates))! : this;
        } else {
            await super.modifyTokenAttribute(attribute, value, isDelta, isBar);
        }
    }

    public override toggleStatusEffect(
        statusId: string,
        options?: Actor.ToggleStatusEffectOptions,
    ): Promise<ActiveEffect.Implementation | boolean | undefined> {
        // Check if actor is immune to status effect
        if (
            statusId in this.system.immunities.condition &&
            this.system.immunities.condition[statusId as Status]
        ) {
            // Notify
            ui.notifications.warn(
                game.i18n.format('GENERIC.Warning.ActorConditionImmune', {
                    actor: this.name,
                    condition: game.i18n.localize(
                        CONFIG.COSMERE.statuses[statusId as Status].label,
                    ),
                }),
            );

            return Promise.resolve(false);
        }

        // Handle as normal
        return super.toggleStatusEffect(statusId, options);
    }

    /* --- Handlers --- */

    protected preCreateEmbeddedDocuments<
        EmbeddedName extends Actor.Embedded.Name,
    >(
        embeddedName: EmbeddedName,
        data:
            | foundry.abstract.Document.CreateDataForName<EmbeddedName>[]
            | undefined,
        operation?: foundry.abstract.Document.Database.CreateOperationForName<EmbeddedName>,
    ): boolean | void {
        if (!data) return;

        if (embeddedName === 'Item') {
            const itemData =
                data as foundry.abstract.Document.CreateDataForName<'Item'>[];

            // Check for singleton items
            SINGLETON_ITEM_TYPES.forEach((type) => {
                // Get the first item of this type
                const item = itemData.find((d) => d.type === type);

                // Filter out any other items of this type
                data = (
                    item
                        ? itemData.filter((d) => d.type !== type || d === item)
                        : itemData
                ) as foundry.abstract.Document.CreateDataForName<EmbeddedName>[];
            });

            // Pre add powers
            itemData.forEach((d, i) => {
                if (d.type === ItemType.Power) {
                    if (this.preAddPower(d as PowerItemCreateData) === false) {
                        itemData.splice(i, 1);
                    }
                }
            });
        }
    }

    protected preAddPower(data: PowerItemCreateData): boolean | void {
        // Ensure a power with the same id does not already exist
        if (
            this.powers.some(
                (i) => i.hasId() && i.system.id === data.system?.id,
            )
        ) {
            ui.notifications.error(
                game.i18n.format(
                    'COSMERE.Item.Power.Notification.PowerExists',
                    {
                        actor: this.name,
                        identifier: data.system.id!,
                    },
                ),
            );
            return false;
        }
    }

    protected postCreateEmbeddedDocuments(
        embeddedName: string,
        documents: foundry.abstract.Document.Any[],
    ): void {
        documents.forEach((doc) => {
            if (embeddedName === 'Item') {
                const item = doc as CosmereItem;

                if (item.isAncestry()) {
                    this.onAncestryAdded(item);
                }
            }
        });
    }

    protected onAncestryAdded(item: AncestryItem) {
        // Find any other ancestry items
        const otherAncestries = this.items.filter(
            (i) => i.isAncestry() && i.id !== item.id,
        );

        // Remove other ancestries
        otherAncestries.forEach((i) => {
            void i.delete();
        });
    }

    /* --- Functions --- */

    /** Returns an embedded document in an actor regardless of how deeply nested it is, if it exists.
     *
     * @param uuid The UUID of the document you want to get, either the whole UUID or partial. Also works with just the document ID.
     * @returns A {@link CosmereActiveEffect}, {@link CosmereItem} or null if no document could be found.
     */
    public getEmbeddedDocumentFromUuid(
        uuid: string,
    ): CosmereActiveEffect | CosmereItem | null {
        const parsedUuid = foundry.utils.parseUuid(uuid);
        const documentId = parsedUuid?.id ?? uuid;
        for (const [, document] of this.traverseEmbeddedDocuments()) {
            // Go to next document if current document does not share UUID and if provided uuid is a partial id and the id does not match
            if (
                document.uuid != uuid &&
                (parsedUuid?.embedded.length !== 0 || document.id != documentId)
            )
                continue;

            if (
                document instanceof CosmereActiveEffect ||
                document instanceof CosmereItem
            ) {
                return document;
            }
        }
        return null;
    }

    public async setMode(modality: string, mode: string) {
        await this.setFlag(SYSTEM_ID, `mode.${modality}`, mode);

        // Check if modality update was blocked
        if (this.getMode(modality) !== mode) return;

        // Get all effects for this modality
        const effects = this.applicableEffects.filter(
            (effect) =>
                effect.parent instanceof CosmereItem &&
                effect.parent.hasModality() &&
                effect.parent.system.modality === modality,
        );

        // Get the effect for the new mode
        const modeEffect = effects.find(
            (effect) => (effect.parent as TalentItem).system.id === mode,
        );

        // Deactivate all other effects
        for (const effect of effects) {
            if (effect !== modeEffect && !effect.disabled) {
                void effect.update({ disabled: true });
            }
        }

        // Activate the mode effect
        if (modeEffect) {
            void modeEffect.update({ disabled: false });
        }
    }

    public async clearMode(modality: string) {
        await this.unsetFlag(SYSTEM_ID, `mode.${modality}`);

        // Check if modality update was blocked
        if (this.getMode(modality)) return;

        // Get all effects for this modality
        const effects = this.effects.filter(
            (effect) =>
                effect.parent instanceof CosmereItem &&
                effect.parent.isTalent() &&
                effect.parent.system.id === modality,
        );

        // Deactivate all effects
        for (const effect of effects) {
            void effect.update({ disabled: true });
        }
    }

    public getMode(modality: string) {
        return this.getFlag(SYSTEM_ID, `mode.${modality}`);
    }

    public async rollHealth() {
        const health = this.system.resources.hea;
        if (!health.max.useRange) return; // If this doesnt use range, then do not roll health
        const range = health.max.range;
        const rolledValue =
            Math.floor(Math.random() * (range.maxRange - range.minRange + 1)) +
            range.minRange;

        await this.update({
            system: {
                // @ts-expect-error Foundry typings incorrectly require all fields of hea.max for this partial update.
                resources: {
                    hea: {
                        max: {
                            range: {
                                value: rolledValue,
                            },
                        },
                        value: rolledValue,
                    },
                },
            },
        });
    }

    public async clearRolledHealth() {
        const health = this.system.resources.hea;
        if (!health.max.useRange) return; // If this doesnt use range, then range isnt used at all

        const average = health.max.range.average;

        await this.update({
            system: {
                // @ts-expect-error Foundry typings incorrectly require all fields of hea.max for this partial update.
                resources: {
                    hea: {
                        max: {
                            range: {
                                value: average,
                            },
                        },
                        value: average,
                    },
                },
            },
        });
    }
    /**
     * Utility function to apply damage to this actor.
     * This function will automatically apply deflect & immunities and
     * send a chat message.
     */
    public async applyDamage(
        instances: DamageInstance | DamageInstance[],
        options: ApplyDamageOptions = {},
    ) {
        if (!Array.isArray(instances)) instances = [instances];

        // Get health resource
        const health = this.system.resources[Resource.Health].value;

        // Get immunities
        const immunities = this.system.immunities;

        let damageDeflect = 0;
        let damageIgnore = 0;
        let damageImmune = 0;
        let healing = 0;
        const appliedImmunities = new Map<DamageType, number>();

        instances.forEach((instance) => {
            // Get damage config
            const damageConfig = instance.type
                ? CONFIG.COSMERE.damageTypes[instance.type]
                : { ignoreDeflect: false };

            const originatingItem = options.originatingItem as ActionItem;
            const originatingItemParent = originatingItem?.parent as WeaponItem;

            const pierce =
                originatingItem?.isStrikeAction &&
                originatingItemParent?.isWeapon() &&
                (originatingItemParent?.system?.traits?.pierce?.active ??
                    false);

            // Checks if damage should be deflected or not
            const ignoreDeflect =
                (pierce ?? false) ||
                (instance.type
                    ? this.system.deflect.types
                        ? !this.system.deflect.types[instance.type]
                        : damageConfig.ignoreDeflect
                    : false);

            const amount = Math.floor(instance.amount);

            // Check if actor is immune to damage type
            if (!!instance.type && immunities.damage[instance.type]) {
                // Add to total immune damage
                damageImmune += instance.amount;

                // Add individual immunities
                appliedImmunities.set(
                    instance.type,
                    (appliedImmunities.get(instance.type) ?? 0) +
                        instance.amount,
                );
                return;
            }

            if (instance.type === DamageType.Healing) {
                healing += amount;
                return;
            }

            if (ignoreDeflect) {
                damageIgnore += amount;
            } else {
                damageDeflect += amount;
            }
        });

        const damageTaken =
            damageIgnore + Math.max(0, damageDeflect - this.deflect) - healing;

        // Store in an object to pass by reference into hooks
        const damage: CosmereHooks.DamageValues = {
            // Unadjusted damage calculation
            calculated: damageTaken,
        };

        /**
         * Hook: preApplyDamage
         */
        if (Hooks.call(HOOKS.PRE_APPLY_DAMAGE, this, damage) === false) return;

        // Apply damage
        const newHealth = Math.max(0, health - damage.calculated);
        await this.update({
            system: {
                resources: {
                    hea: {
                        value: newHealth,
                    },
                },
            },
        });
        // Actual damage that was applied
        damage.dealt = health - newHealth;

        /**
         * Hook: applyDamage
         */
        Hooks.callAll(HOOKS.APPLY_DAMAGE, this, damage);

        if (options.chatMessage ?? true) {
            const { damageTaken, target, undo } = {
                damageTaken: damage.calculated,
                target: this.uuid,
                undo: true,
            };

            // Whether or not the damage is actually healing
            const isHealing = damageTaken < 0;

            // let immunityList = Object.entries(appliedImmunities) as [
            //     DamageType,
            //     number,
            // ][];
            // immunityList = immunityList.sort(
            //     ([, amountA], [, amountB]) => amountB - amountA,
            // );
            const immunitiesBreakdown = `<span class="immunity-total">${damageImmune} <i class="fas fa-shield"></i></span>`;
            const calculationDeflect =
                damageDeflect > 0
                    ? `${this.deflect} <i data-tooltip="COSMERE.Actor.Statistics.Deflect" class='fas fa-shield-halved'></i>`
                    : undefined;
            const calculationIgnore =
                damageIgnore > 0
                    ? `${damageIgnore} <i data-tooltip="COSMERE.Damage.IgnoreDeflect" class='fas fa-shield-slash'></i>`
                    : undefined;
            const calculationImmune =
                damageImmune > 0 ? immunitiesBreakdown : undefined;

            // Combine calculations
            const calculation = [
                [
                    damageDeflect + damageImmune,
                    calculationDeflect,
                    calculationImmune,
                ]
                    .filter((v) => !!v)
                    .join(' - '),
                calculationIgnore,
            ]
                .filter((v) => !!v)
                .join(' + ');

            const sectionHTML = await renderSystemTemplate(
                TEMPLATES.CHAT_CARD_DAMAGE_TAKEN,
                {
                    type: isHealing ? 'healing' : 'injury',
                    img: isHealing
                        ? 'icons/magic/life/cross-beam-green.webp'
                        : 'icons/skills/wounds/injury-stitched-flesh-red.webp',
                    title: game.i18n.format(
                        `COSMERE.ChatMessage.${isHealing ? 'ApplyHealing' : 'ApplyDamage'}`,
                        {
                            actor: this.name,
                            amount: Math.abs(damageTaken).toFixed(),
                        },
                    ),
                    subtitle: isHealing
                        ? undefined
                        : game.i18n.format(
                              'COSMERE.ChatMessage.DamageCalculation',
                              { calculation },
                          ),
                    tooltip: isHealing
                        ? 'COSMERE.ChatMessage.Buttons.UndoHealing'
                        : 'COSMERE.ChatMessage.Buttons.UndoDamage',
                    undo,
                    targetUuid: target,
                    damageTaken,
                    preDmgHealth: health,
                },
            );

            const messageData: ChatMessage.CreateData = {
                type: ChatMessageType.DamageNotification,
                author: game.user.id,
                speaker: ChatMessage.getSpeaker({
                    actor: this,
                }),
                content: sectionHTML,
            };

            // Create chat message
            await ChatMessage.create(messageData);
        }
    }

    public async applyHealing(amount: number) {
        return this.applyDamage([{ amount, type: DamageType.Healing }]);
    }

    /**
     * Utility function to get the modifier for a given attribute for this actor.
     * @param attributeId The attribute to get the modifier for
     */
    public getAttributeMod(attributeId: Attribute): number {
        // Get attribute
        const attribute = this.system.attributes[attributeId];
        return attribute.value + attribute.bonus;
    }

    /**
     * Utility function to get the modifier for a given skill for this actor.
     * @param skillId The skill to get the modifier for
     * @param attributeOverride An optional attribute override, used instead of the default attribute
     */
    public getSkillMod(skillId: Skill, attributeOverride?: Attribute): number {
        // Get attribute id
        const attributeId =
            attributeOverride ?? CONFIG.COSMERE.skills[skillId].attribute;

        // Get skill rank
        const rank = this.system.skills[skillId]?.rank ?? 0;

        // Get attribute value
        const attributeMod = this.getAttributeMod(attributeId);

        return attributeMod + rank;
    }

    public override getRollData(): CosmereRollData {
        const data = {
            source: this,
            attributes: this.system.attributes,
            skills: this.system.skills,
            deflect: this.deflect,
            scalar: this._getScalarRollData(),
            targets: getTargetDescriptors(),
        } as CosmereRollData;

        return data;
    }

    private _getScalarRollData() {
        return {
            damage: {
                unarmed: this.getFormulaFromScalarAttribute(
                    Attribute.Strength,
                    CONFIG.COSMERE.scaling.damage.unarmed.strength,
                ),
            },
            power: {
                ...this.powers.reduce(
                    (scaling, power) => {
                        // Get the power skill id
                        const skillId = power.system.skill;
                        if (!skillId) return scaling;

                        // Get the skill
                        const skill = this.system.skills[skillId];
                        if (!skill?.unlocked) return scaling;

                        // Add scaling
                        scaling[power.system.id] = {
                            die: this.getFormulaFromScalar(
                                skill.rank,
                                CONFIG.COSMERE.scaling.power.die.ranks,
                            ),
                            'effect-size': this.getFormulaFromScalar(
                                skill.rank,
                                CONFIG.COSMERE.scaling.power.effectSize.ranks,
                            ),
                        };

                        return scaling;
                    },
                    {} as Record<string, { die: string; 'effect-size': Size }>,
                ),
            },
        };
    }

    public generateSkillTest(
        skillId: Skill,
        options: CosmereSkillRollOptions = {},
        source: CosmereActor | CosmereItem = this,
    ): CosmereRoll[] {
        const rolls = [] as CosmereRoll[];

        const data = source.getRollData() as CosmereSkillRollData;

        data.skill = skillId;
        const skill = this.system.skills[skillId];

        data.attribute = options.attribute ?? skill.attribute;
        const attribute = this.system.attributes[data.attribute];

        data.mod = options.attribute
            ? attribute.value + attribute.bonus + skill.rank + skill.mod.bonus
            : skill.mod.value;

        let root;
        switch (options.advantageMode) {
            case AdvantageMode.Advantage:
                root = '2d20kh';
                break;
            case AdvantageMode.Disadvantage:
                root = '2d20kl';
                break;
            case AdvantageMode.None:
            default:
                root = '1d20';
                break;
        }

        data.parts = [root, '@mod'];

        const skillRoll = new CosmereSkillRoll(
            data.parts.join(' + '),
            data,
            options,
        );

        rolls.push(skillRoll);

        if (options.raiseStakes) {
            const dataPlot = source.getRollData();
            dataPlot.parent = skillRoll.uuid;
            dataPlot.parts = ['1dp'];

            rolls.push(
                new CosmerePlotRoll(dataPlot.parts.join(' + '), dataPlot, {}),
            );
        }

        return rolls;
    }

    /**
     * Rolls a skill test for the given skill from the actor
     * @param skillId The ID of the skill to roll from the actor.
     * @param options Additional options for the skill test.
     * @returns The roll object for the skill test.
     */
    public async rollSkill(
        skillId: Skill,
        options: CosmereSkillRollOptions = {},
    ): Promise<CosmereRoll[]> {
        const rolls = [] as CosmereRoll[];

        const { fastForward, advantageMode, raiseStakes } =
            determineConfigurationMode(options);

        options = foundry.utils.mergeObject(
            {
                chatMessage: true,
                speaker: ChatMessage.getSpeaker({ actor: this }),
                rollMode: game.settings.get('core', 'rollMode'),
                configure: !fastForward,
                advantageMode,
                raiseStakes,
            },
            options,
        );

        rolls.push(...this.generateSkillTest(skillId, options));

        return await executeRolls(rolls, options);
    }

    /**
     * Utility function to roll an item for this actor.
     * Rolling does NOT include any usage workflow actions
     * like resource consumption or usage hooks.
     */
    public async rollItem(
        item: CosmereItem,
        options: CosmereRollOptions = {},
    ): Promise<CosmereRoll[]> {
        return item.roll({
            ...options,
            actor: this,
        });
    }

    public async rollInjury(
        options: CosmereRollOptions = {},
    ): Promise<CosmereRoll[]> {
        const rolls = [] as CosmereRoll[];

        options = foundry.utils.mergeObject(
            {
                chatMessage: true,
                speaker: ChatMessage.getSpeaker({ actor: this }),
            },
            options,
        );

        const data = this.getRollData() as CosmereInjuryRollData;

        data.mod =
            this.system.injuryRollBonus + this.system.injuries.value * -5;
        data.character = this.name;
        data.parts = ['1d20', '@deflect', '@mod'];

        rolls.push(
            new CosmereInjuryRoll(data.parts.join(' + '), data, options),
        );

        return await executeRolls(rolls, options);
    }

    /**
     * Utility function to use an item for this actor.
     * Invokes the full usage workflow with:
     * - Resource consumption
     * - Modality
     * - `cosmere-rpg.preUseItem` and `cosmere-rpg.useItem` hook invocation
     */
    public async useItem(
        item: CosmereItem,
        options: CosmereRollOptions = {},
    ): Promise<CosmereRoll[]> {
        return item.use({
            ...options,
            actor: this,
        });
    }

    /**
     * Utility function to roll an item for this actor
     */
    // public async rollItem(
    //     item: CosmereItem,
    //     options?: Omit<CosmereItem.RollOptions, 'actor'>,
    // ): Promise<D20Roll | null> {
    //     return item.roll({ ...options, actor: this });
    // }

    //public async rollInjury() {
    //     // Get roll table
    //     const table = (await fromUuid(
    //         CONFIG.COSMERE.injury.durationTable,
    //     )) as unknown as RollTable;

    //     // Get injury roll bonus
    //     const bonus = this.system.injuryRollBonus;

    //     // Get injuries modifier
    //     const injuriesModifier = this.system.injuries.value * -5;

    //     // Build formula
    //     const formula = ['1d20', this.deflect, bonus, injuriesModifier].join(
    //         ' + ',
    //     );

    //     // Roll
    //     const roll = new foundry.dice.Roll(formula);

    //     /**
    //      * Hook: preRollInjuryType
    //      */
    //     if (
    //         Hooks.call(
    //             HOOKS.PRE_INJURY_TYPE_ROLL,
    //             roll, // Roll object
    //             this, // Source
    //         ) === false
    //     )
    //         return;

    //     // NOTE: Draw function type definition is wrong, must use `any` type as a workaround
    //     /* eslint-disable @typescript-eslint/no-explicit-any */
    //     const draw = await table.draw({
    //         roll,
    //         displayChat: false,
    //     } as any);
    //     /* eslint-Enable @typescript-eslint/no-explicit-any */

    //     // Get result
    //     const result = draw.results[0];

    //     /**
    //      * Hook: rollInjuryType
    //      */
    //     Hooks.callAll(
    //         HOOKS.INJURY_TYPE_ROLL,
    //         roll, // Evaluated roll
    //         result, // Table result
    //         this, // Source
    //     );

    //     // Get injury data
    //     const data = result.getFlag(SYSTEM_ID, 'injury-data');

    //     const rolls = [];
    //     if (
    //         data.type !== InjuryType.Death &&
    //         data.type !== InjuryType.PermanentInjury
    //     ) {
    //         // Roll duration
    //         const durationRoll = new foundry.dice.Roll(data.durationFormula);

    //         /**
    //          * Hook: preRollInjuryDuration
    //          */
    //         if (
    //             Hooks.call(
    //                 HOOKS.PRE_INJURY_DURATION_ROLL,
    //                 durationRoll, // Roll object
    //                 this, // Source
    //             ) === false
    //         )
    //             return;

    //         await durationRoll.evaluate();
    //         rolls.push(durationRoll);

    //         /**
    //          * Hook: rollInjuryDuration
    //          *
    //          * Passes the evaluated roll
    //          */
    //         Hooks.callAll(
    //             HOOKS.INJURY_DURATION_ROLL,
    //             durationRoll, // Roll object
    //             this, // Source
    //             {}, // Options
    //         );
    //     }

    //     const flags = {} as Record<string, any>;
    //     flags[SYSTEM_ID] = {
    //         message: {
    //             type: MESSAGE_TYPES.INJURY,
    //         },
    //         injury: {
    //             details: result,
    //             roll: draw.roll,
    //         },
    //     };

    //     // Chat message
    //     await ChatMessage.create({
    //         author: game.user.id,
    //         speaker: ChatMessage.getSpeaker({
    //             actor: this,
    //         }),
    //         flags,
    //         rolls,
    //     });
    //}

    /**
     * Utility function to modify a skill value
     */
    public async modifySkillRank(
        skillId: Skill,
        change: number,
        render?: boolean,
    ): Promise<void>;

    /**
     * Utility function to increment/decrement a skill value
     */
    public async modifySkillRank(
        skillId: Skill,
        increment: boolean,
        render?: boolean,
    ): Promise<void>;

    public async modifySkillRank(
        skillId: Skill,
        param1: boolean | number = true,
        render = true,
    ) {
        const incrementBool = typeof param1 === 'boolean' ? param1 : true;
        const changeAmount = typeof param1 === 'number' ? param1 : 1;

        const skillpath = `system.skills.${skillId}.rank`;
        const skill = this.system.skills[skillId];
        if (incrementBool) {
            await this.update(
                { [skillpath]: Math.clamp(skill.rank + changeAmount, 0, 5) },
                { render },
            );
        } else {
            await this.update(
                { [skillpath]: Math.clamp(skill.rank - changeAmount, 0, 5) },
                { render },
            );
        }
    }

    /**
     * Utility function to handle short resting.
     * This function takes care of rolling the recovery die.
     * Automatically applies the appropriate Medicine modifier.
     */
    public async shortRest(options: ShortRestOptions = {}) {
        if (!this.isCharacter()) return;

        // Defaults
        options.dialog = options.dialog ?? true;

        // Show the dialog if required
        if (options.dialog) {
            const result = await ShortRestDialog.show(this, options);

            if (!result?.performRest) return;

            options.tendedBy = result.tendedBy;
        }

        /**
         * Hook: preRest
         */
        if (Hooks.call(HOOKS.PRE_REST, this, RestType.Short) === false) {
            return;
        }

        // Get Medicine mod, if required
        const mod = options.tendedBy
            ? options.tendedBy.system.skills.med.mod.value
            : undefined;

        // Construct formula
        const formula = [this.system.recovery.die.value, mod]
            .filter((v) => !!v)
            .join(' + ');

        // Configure the roll
        const roll = Roll.create(formula);

        /**
         * Hook: preShortRestRecoveryRoll
         */
        if (
            Hooks.call(
                HOOKS.PRE_SHORT_REST_RECOVERY_ROLL,
                roll, // Roll object
                this, // Source
            ) === false
        )
            return;

        // Evaluate the roll
        await roll.evaluate();

        /**
         * Hook: shortRestRecoveryRoll
         */
        Hooks.callAll(
            HOOKS.SHORT_REST_RECOVERY_ROLL,
            roll, // Roll object
            this, // Source
            {}, // Options
        );

        // Set up flavor
        let flavor = game.i18n
            .localize('ROLLS.Recovery')
            .replace('[character]', this.name);
        if (options.tendedBy) {
            flavor += ` ${game.i18n
                .localize('ROLLS.RecoveryTend')
                .replace('[tender]', options.tendedBy.name)}`;
        }

        // Chat message
        await roll.toMessage({
            flavor,
        });

        /**
         * Hook: rest
         */
        Hooks.callAll(HOOKS.REST, this, RestType.Short);
    }

    /**
     * Utility function to handle long resting.
     * Long resting grants the following benefits:
     * - Recover all lost health
     * - Recover all lost focus
     * - Reduce Exhausted penalty by 1 (TODO)
     */
    public async longRest(options: LongRestOptions = {}) {
        // Defaults
        options.dialog = options.dialog ?? true;

        // Show the confirm dialog if required
        if (options.dialog) {
            const shouldContinue = await new Promise((resolve) => {
                void new foundry.applications.api.DialogV2({
                    window: {
                        title: 'COSMERE.Actor.Sheet.LongRest',
                    },
                    content: `<span>${game.i18n.localize(
                        'DIALOG.LongRest.ShouldPerform',
                    )}</span>`,
                    buttons: [
                        {
                            label: 'GENERIC.Button.Continue',
                            action: 'continue',
                            // NOTE: Callback must be async
                            // eslint-disable-next-line @typescript-eslint/require-await
                            callback: async () => resolve(true),
                        },
                        {
                            label: 'GENERIC.Button.Cancel',
                            action: 'cancel',
                            // eslint-disable-next-line @typescript-eslint/require-await
                            callback: async () => resolve(false),
                        },
                    ],
                }).render(true);
            });

            if (!shouldContinue) return;
        }

        /**
         * Hook: preRest
         */
        if (Hooks.call(HOOKS.PRE_REST, this, RestType.Long) === false) return;

        // Update the actor
        await this.update({
            system: {
                resources: {
                    hea: {
                        value: this.system.resources.hea.max.value,
                    },
                    foc: {
                        value: this.system.resources.foc.max.value,
                    },
                },
            },
        });

        /**
         * Hook: rest
         */
        Hooks.callAll(HOOKS.REST, this, RestType.Long);
    }

    // public getRollData(): CosmereActorRollData<SubType> {
    //     const tokens = this.getActiveTokens();
    //     const data = {
    //         ...(super.getRollData() as ActorRollData<SubType>),

    //         name: this.name,

    //         // Attributes shorthand
    //         attributes: (
    //             Object.keys(CONFIG.COSMERE.attributes) as Attribute[]
    //         ).reduce(
    //             (data, attrId) => ({
    //                 ...data,
    //                 [attrId]: this.system.attributes[attrId].value,
    //             }),
    //             {} as Record<Attribute, number>,
    //         ),

    //         // Skills
    //         skills: (
    //             Object.keys(CONFIG.COSMERE.skills) as Skill[]
    //         ).reduce(
    //             (data, skillId) => ({
    //                 ...data,
    //                 [skillId]: {
    //                     rank: this.system.skills[skillId].rank,
    //                     mod: this.system.skills[skillId].mod.value,
    //                 },
    //             }),
    //             {} as Record<Skill, { rank: number; mod: number }>,
    //         ),

    //         // Scalars
    //         scalar: {
    //             damage: {
    //                 unarmed: this.getFormulaFromScalarAttribute(
    //                     Attribute.Strength,
    //                     CONFIG.COSMERE.scaling.damage.unarmed.strength,
    //                 ),
    //             },
    //             power: {
    //                 ...this.powers.reduce(
    //                     (scaling, power) => {
    //                         // Get the power skill id
    //                         const skillId = power.system.skill;
    //                         if (!skillId) return scaling;

    //                         // Get the skill
    //                         const skill = this.system.skills[skillId];
    //                         if (!skill?.unlocked) return scaling;

    //                         // Add scaling
    //                         scaling[power.system.id] = {
    //                             die: this.getFormulaFromScalar(
    //                                 skill.rank,
    //                                 CONFIG.COSMERE.scaling.power.die.ranks,
    //                             ),
    //                             'effect-size': this.getFormulaFromScalar(
    //                                 skill.rank,
    //                                 CONFIG.COSMERE.scaling.power.effectSize
    //                                     .ranks,
    //                             ),
    //                         };

    //                         return scaling;
    //                     },
    //                     {} as Record<
    //                         string,
    //                         { die: string; 'effect-size': Size }
    //                     >,
    //                 ),
    //             },
    //         },

    //         token: tokens.length > 0 ? { name: tokens[0]?.name } : undefined,

    //         // Hook data
    //         source: this,
    //     };

    //     const registeredData = this.getRegisteredRollData(data) as Record<
    //         string,
    //         unknown
    //     >;

    //     return foundry.utils.mergeObject(data, registeredData, {
    //         insertKeys: true,
    //         insertValues: true,
    //         overwrite: true,
    //         recursive: true,
    //     }) as CosmereActorRollData<SubType>;
    // }

    /**
     * Utility Function to determine a formula value based on a scalar plot of an attribute value
     */
    // public getRegisteredRollData(
    //     initialRollData: CosmereActorRollData<SubType>,
    // ): AnyObject {
    //     const registeredData: AnyObject = {};
    //     for (const key in CONFIG.COSMERE.rollData) {
    //         const rollData = CONFIG.COSMERE.rollData[key];

    //         if (!rollData.types.includes(this.type)) {
    //             continue;
    //         }

    //         const originalData = foundry.utils.getProperty(
    //             initialRollData,
    //             key,
    //         ) as object | string | number | undefined;
    //         if (!rollData.override && originalData && originalData !== 0) {
    //             continue;
    //         }

    //         const value = this.parseRollData(rollData.data);

    //         foundry.utils.setProperty(registeredData, key, value);
    //     }

    //     return registeredData;
    // }

    public getEnricherData() {
        const actor = this.getRollData();
        const targets = getTargetDescriptors();

        return {
            actor,
            target: targets.length > 0 ? targets[0] : undefined,
        } as const satisfies EnricherData<SubType>;
    }

    public *allApplicableEffects() {
        for (const effect of this.effects) {
            yield effect;
        }
        if (CONFIG.ActiveEffect.legacyTransferral) return;
        for (const item of this.items) {
            for (const effect of item.effects) {
                if (effect.transfer) yield effect;
            }

            for (const effect of item.nestedEffects) {
                if (effect.transfer) yield effect;
            }
        }
    }

    /**
     * Utility Function to determine a formula value based on a scalar plot of an attribute value
     */
    public getFormulaFromScalarAttribute<T extends string = string>(
        attrId: Attribute,
        scale: AttributeScale<T>[],
    ) {
        // Get the attribute
        const attr = this.system.attributes[attrId];
        const value = attr.value + attr.bonus;
        return this.getFormulaFromScalar<T>(value, scale);
    }

    public getFormulaFromScalar<T extends string = string>(
        value: number,
        scale: AttributeScale<T>[],
    ) {
        for (const range of scale) {
            if (
                ('value' in range && value === range.value) ||
                ('min' in range && value >= range.min && value <= range.max)
            ) {
                return range.formula;
            }
        }

        // Default to the first (assumed lowest) formula
        return scale[0].formula;
    }

    /**
     * Utility Function to parse the formula of config roll data.
     */

    public parseRollData(dataList: (string | number)[]): number {
        let value = 0;
        let operator = '+';

        dataList.forEach((data) => {
            switch (data) {
                case '+':
                case '-':
                case '*':
                case '/':
                case '%': {
                    operator = data;
                    break;
                }
                default: {
                    let val = data as number;
                    if (typeof data === 'string') {
                        const property = foundry.utils.getProperty(
                            this,
                            data,
                        ) as number;
                        if (typeof property === 'number') {
                            val = property;
                        }
                    }

                    switch (operator) {
                        case '+': {
                            value += val;
                            break;
                        }
                        case '-': {
                            value -= val;
                            break;
                        }
                        case '*': {
                            value *= val;
                            break;
                        }
                        case '/': {
                            value /= val;
                            break;
                        }
                        case '%': {
                            value %= val;
                            break;
                        }
                    }
                }
            }
        });

        return value;
    }

    /**
     * Utility function to determine if an actor has a given expertise
     */
    public hasExpertise(expertise: Expertise): boolean;
    public hasExpertise(type: ExpertiseType, id: string): boolean;
    public hasExpertise(
        ...args: [Expertise] | [ExpertiseType, string]
    ): boolean {
        return containsExpertise(
            this.system.expertises as unknown as Collection<Expertise>,
            ...args,
        );
    }

    /**
     * Utility function to determine if an actor has a given immunity
     * I know there's a neater way to do this...
     */
    public hasImmunity(type: ImmunityType, name: DamageType | Status): boolean {
        return type === ImmunityType.Damage
            ? this.system.immunities[type][name as DamageType]
            : this.system.immunities[type][name as Status];
    }

    /**
     * Utility function to determine if an actor has a given talent
     */
    public hasTalent(id: string): boolean {
        return this.talents.some((talent) => talent.system.id === id);
    }

    /**
     * Utility function to determine if the actor meets the
     * given talent prerequisites.
     */
    public hasTalentPreRequisites(
        prerequisites: Collection<TalentTree.Node.Prerequisite>,
        tree?: TalentTreeItem,
    ): boolean {
        if (!this.isCharacter()) return false;
        return characterMeetsTalentPrerequisites(this, prerequisites, tree);
    }

    /**
     * Utility function to determine if an actor has a given goal
     */
    public hasGoal(id: string): boolean {
        return this.goals.some((goal) => goal.system.id === id);
    }

    /**
     * Utility function to determine if an actor has completed a given goal
     */
    public hasCompletedGoal(id: string): boolean {
        return this.goals.some(
            (goal) => goal.system.id === id && goal.system.level === 3,
        );
    }
}

declare module '@league-of-foundry-developers/foundry-vtt-types/configuration' {
    interface DocumentClassConfig {
        Actor: typeof CosmereActor;
    }

    interface ConfiguredActor<SubType extends Actor.SubType> {
        document: CosmereActor<SubType>;
    }

    interface FlagConfig {
        Actor: {
            'cosmere-rpg': {
                automation: object;
                'automation.token': object;
                'automation.token.vision': boolean;
                'automation.token.size': boolean;
                sheet: object;
                'sheet.mode': 'edit' | 'view';
                'sheet.expertisesCollapsed': boolean;
                'sheet.immunitiesCollapsed': boolean;
                'sheet.skillsCollapsed': boolean;
                'sheet.hideUnranked': boolean;
                'sheet.autosetPrototypeTokenValues': boolean;
                goals: object;
                'goals.hide-completed': boolean;
                [key: `meta.update.mode.${string}`]: string;
                [key: `mode.${string}`]: string;

                /**
                 * The following keys belong to the Erudition macro
                 * they were ported over from the Stormlight Handbook as is.
                 * Declaring them in erudition/index.ts was not allowing the Actor
                 * definition to be merged and a proper way to merge them will need
                 * to be researched to make this cleaner
                 */
                [FLAGS.SKILLS_COUNT]: number;
                [FLAGS.SKILLS_GROUPS]: AttributeGroup[];
                [FLAGS.SKILLS_INCREASE]: number;
                [FLAGS.SKILLS_SELECTED]: Skill[];
                [FLAGS.EXPERTISES_COUNT]: number;
                [FLAGS.EXPERTISES_TYPES]: ExpertiseType[];
                [FLAGS.EXPERTISES_SELECTED]: Expertise[];
                [key: `skills.${string}.temporaryRanks`]: number;
            };
        };

        TableResult: {
            [SYSTEM_ID]: {
                'injury-data': {
                    type: InjuryType;
                    durationFormula: string;
                };
            };
        };
    }
}
