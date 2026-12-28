import {
    ActionType,
    ItemType,
    ActivationType,
    ActionCostType,
    ItemConsumeType,
    Resource,
} from '@system/types/cosmere';
import {
    ItemListSection,
    DynamicItemListSectionGenerator,
} from '@system/types/application/actor/components/item-list';
import {
    ActorItemListComponent,
    AdditionalItemData,
} from '@system/applications/actor/components/item-list';

// Documents
import { CosmereItem, ActionItem } from '@system/documents/item';
import { CosmereActor } from '@system/documents/actor';
import { ItemRelationship } from '@system/data/item/mixins/relationships';

// Utils
import AppUtils from '@system/applications/utils';
import { AppContextMenu } from '@system/applications/utils/context-menu';

// Component imports
import { BaseActorSheet, BaseActorSheetRenderContext } from '../base';
import { SortMode } from './search-bar';

// Constants
import { SYSTEM_ID } from '@src/system/constants';
import { TEMPLATES } from '@src/system/utils/templates';
import { areKeysPressed } from '@src/system/utils/generic';
import { KEYBINDINGS } from '@src/system/settings';

interface ActionListSectionData extends ItemListSection {
    items: (CosmereItem | [CosmereItem, ActionItem[]])[]; // Either an action item, or a parent item with its actions
    itemData: Record<string, AdditionalItemData>;
}

export interface ActorActionsListComponentRenderContext extends BaseActorSheetRenderContext {
    actionsSearch?: {
        text: string;
        sort: SortMode;
    };
}

// Constants
export const STATIC_SECTIONS: Record<string, ItemListSection> = {
    weapons: {
        id: 'weapons',
        sortOrder: 0,
        label: 'COSMERE.Item.Type.Weapon.label_plural',
        itemTypeLabel: 'COSMERE.Item.Type.Weapon.label_action',
        default: false,
        filter: (item: CosmereItem) => item.isWeapon(),
    },
    armor: {
        id: 'armor',
        sortOrder: 400,
        label: 'COSMERE.Item.Type.Armor.label_plural',
        itemTypeLabel: 'COSMERE.Item.Type.Armor.label_action',
        default: false,
        filter: (item: CosmereItem) => item.isArmor(),
    },
    equipment: {
        id: 'equipment',
        sortOrder: 500,
        label: 'COSMERE.Item.Type.Equipment.label_plural',
        itemTypeLabel: 'COSMERE.Item.Type.Equipment.label_action',
        default: false,
        filter: (item: CosmereItem) => item.isEquipment(),
    },
    'basic-actions': {
        id: 'basic-actions',
        sortOrder: 600,
        label: 'COSMERE.Item.Action.Type.Basic.label_plural',
        itemTypeLabel: 'COSMERE.Item.Action.Type.Basic.label',
        default: true,
        filter: (item: CosmereItem) =>
            item.isAction() && !(item.parent instanceof CosmereItem),
        new: (parent: CosmereActor) =>
            CosmereItem.create(
                {
                    type: ItemType.Action,
                    name: game.i18n.localize('COSMERE.Item.Type.Action.New'),
                    system: {
                        // type: ActionType.Basic,
                        activation: {
                            type: ActivationType.Utility,
                            cost: {
                                type: ActionCostType.Action,
                                value: 1,
                            },
                        },
                    },
                },
                { parent },
            ),
    },
};

export const DYNAMIC_SECTIONS: Record<string, DynamicItemListSectionGenerator> =
    {
        powers: (actor: CosmereActor) => {
            // Get powers
            const powers = actor.powers;

            const powersWithoutChildren = powers.filter(
                (p) => !p.hasRelationshipOfType(ItemRelationship.Type.Child),
            );
            const powersWithChildren = powers.filter((p) =>
                p.hasRelationshipOfType(ItemRelationship.Type.Child),
            );

            // Get list of unique power types
            const powerTypes = [
                ...new Set(powersWithoutChildren.map((p) => p.system.type)),
            ];

            return [
                ...powerTypes.map((type) => {
                    // Get config
                    const config = CONFIG.COSMERE.power.types[type];

                    return {
                        id: type,
                        sortOrder: 100,
                        label: game.i18n.localize(config.plural),
                        itemTypeLabel: game.i18n.localize(config.label),
                        default: false,
                        filter: (item: CosmereItem) =>
                            item.isPower() &&
                            item.system.type === type &&
                            !item.hasRelationshipOfType(
                                ItemRelationship.Type.Child,
                            ),
                    };
                }),
                ...powersWithChildren.map((power) => ({
                    id: power.system.id,
                    sortOrder: 150,
                    label: game.i18n.format(
                        'COSMERE.Actor.Sheet.Actions.BaseSectionName',
                        {
                            type: power.name,
                        },
                    ),
                    itemTypeLabel: `${power.name} ${game.i18n?.localize('COSMERE.Item.Type.Action.label')}`,
                    default: true,
                    filter: (item: CosmereItem) =>
                        (item.isPower() &&
                            item.system.id === power.system.id) ||
                        (item.hasRelationships() &&
                            item.isRelatedTo(
                                power,
                                ItemRelationship.Type.Parent,
                            )),
                    new: (parent: CosmereActor) =>
                        CosmereItem.create(
                            {
                                type: ItemType.Action,
                                name: game.i18n.localize(
                                    'COSMERE.Item.Type.Action.New',
                                ),
                                system: {
                                    activation: {
                                        type: ActivationType.Utility,
                                        cost: {
                                            type: ActionCostType.Action,
                                            value: 1,
                                        },
                                    },
                                },
                                flags: {
                                    [SYSTEM_ID]: {
                                        meta: {
                                            origin: {
                                                type: ItemType.Power,
                                                id: power.system.id,
                                            },
                                        },
                                    },
                                },
                            },
                            { parent },
                        ) as Promise<CosmereItem>,
                })),
            ];
        },
        paths: (actor: CosmereActor) => {
            // Get paths
            const paths = actor.paths;

            return paths.map((path) => ({
                id: path.system.id,
                sortOrder: 200,
                label: game.i18n.format(
                    'COSMERE.Actor.Sheet.Actions.BaseSectionName',
                    {
                        type: path.name,
                    },
                ),
                itemTypeLabel: `${path.name} ${game.i18n?.localize('COSMERE.Item.Type.Action.label')}`,
                default: true,
                filter: (item: CosmereItem) =>
                    item.hasRelationships() &&
                    item.isRelatedTo(path, ItemRelationship.Type.Parent),
                new: (parent: CosmereActor) =>
                    CosmereItem.create(
                        {
                            type: ItemType.Action,
                            name: game.i18n.localize(
                                'COSMERE.Item.Type.Action.New',
                            ),
                            system: {
                                path: path.system.id,
                                activation: {
                                    type: ActivationType.Utility,
                                    cost: {
                                        type: ActionCostType.Action,
                                        value: 1,
                                    },
                                },
                            },
                        },
                        { parent },
                    ) as Promise<CosmereItem>,
            }));
        },
        ancestry: (actor: CosmereActor) => {
            // Get ancestry
            const ancestry = actor.ancestry;

            if (!ancestry) return [];

            return [
                {
                    id: ancestry.system.id,
                    sortOrder: 300,
                    label: game.i18n.format(
                        'COSMERE.Actor.Sheet.Actions.BaseSectionName',
                        {
                            type: ancestry.name,
                        },
                    ),
                    itemTypeLabel: `${ancestry.name} ${game.i18n?.localize('COSMERE.Item.Type.Action.label')}`,
                    default: false,
                    filter: (item: CosmereItem) =>
                        item.hasRelationships() &&
                        item.isRelatedTo(
                            ancestry,
                            ItemRelationship.Type.Parent,
                        ),
                    new: (parent: CosmereActor) =>
                        CosmereItem.create(
                            {
                                type: ItemType.Action,
                                name: game.i18n.localize(
                                    'COSMERE.Item.Type.Action.New',
                                ),
                                system: {
                                    ancestry: ancestry.system.id,
                                    activation: {
                                        type: ActivationType.Utility,
                                        cost: {
                                            type: ActionCostType.Action,
                                            value: 1,
                                        },
                                    },
                                },
                            },
                            { parent },
                        ),
                },
            ];
        },
    };

const MISC_SECTION: ItemListSection = {
    id: 'misc-actions',
    label: 'COSMERE.Actor.Sheet.Actions.MiscSectionName',
    default: false,
    filter: () => false, // Filter function is not used for this section
};

export class ActorActionsListComponent extends ActorItemListComponent {
    static TEMPLATE = `${TEMPLATES.DIRECTORY}${TEMPLATES.ACTOR_BASE_ACTIONS_LIST}`;

    /**
     * NOTE: Unbound methods is the standard for defining actions
     * within ApplicationV2
     */
    /* eslint-disable @typescript-eslint/unbound-method */
    static readonly ACTIONS = {
        ...super.ACTIONS,
        'decrease-resource': this.onDecreaseResource,
        'increase-resource': this.onIncreaseResource,
    };
    /* eslint-enable @typescript-eslint/unbound-method */

    public static async onDecreaseResource(
        this: ActorActionsListComponent,
        event: Event,
    ) {
        await this.triggerResourceChange(event, false);
    }

    public static async onIncreaseResource(
        this: ActorActionsListComponent,
        event: Event,
    ) {
        await this.triggerResourceChange(event, true);
    }

    private async triggerResourceChange(
        this: ActorActionsListComponent,
        event: Event,
        increase = true,
    ) {
        // Get item
        const item = await AppUtils.getItemFromEvent(
            event,
            this.application.actor,
        );
        if (!item) return;
        if (!item.hasResources()) return;
        const primaryResource = item.system.primaryResource;
        if (primaryResource === 'none') return;

        let modifier = increase ? 1 : -1;

        if (areKeysPressed(KEYBINDINGS.CHANGE_QUANTITY_BY_5)) {
            modifier *= 5;
        } else if (areKeysPressed(KEYBINDINGS.CHANGE_QUANTITY_BY_10)) {
            modifier *= 10;
        } else if (areKeysPressed(KEYBINDINGS.CHANGE_QUANTITY_BY_50)) {
            modifier *= 50;
        }

        const resource = item.getResource(primaryResource);
        if (!resource) return;

        const newResourceValue =
            resource.value + modifier < resource.max
                ? resource.value + modifier
                : resource.max;

        await item.update(
            {
                system: {
                    resources: {
                        [primaryResource]: {
                            value: newResourceValue,
                        },
                    },
                },
            },
            { render: false },
        );
        await this.render();
    }

    /* --- Context --- */

    public async _prepareContext(
        params: unknown,
        context: ActorActionsListComponentRenderContext,
    ) {
        // Get all activatable items (actions and items with actions)
        const activatableItems = Array.from(
            this.application.actor.items,
        ).filter((item) => item.isAction() || item.hasUsableActions);

        const actions = activatableItems.flatMap((item) =>
            item.isAction() ? [item] : item.actions,
        );

        for (const effect of this.application.actor.applicableEffects) {
            if (effect.active) {
                for (const effAction of effect.items) {
                    activatableItems.push(effAction);
                }
            }
        }

        // Ensure all actions have an expand state record
        actions.forEach((item) => {
            if (!(item.id! in this.itemState)) {
                this.itemState[item.id!] = {
                    expanded: false,
                };
            }
        });

        const searchText = context.actionsSearch?.text ?? '';
        const sortMode = context.actionsSearch?.sort ?? SortMode.Alphabetic;

        // Prepare sections
        this.sections = this.prepareSections();

        // Set section expanded defaults
        this.setSectionExpandedDefaults();

        // Prepare sections data
        const sectionsData = await this.prepareSectionsData(
            this.sections,
            activatableItems,
            searchText,
            sortMode,
        );

        return {
            ...context,

            sections: sectionsData.filter(
                (section) =>
                    section.items.length > 0 ||
                    (this.application.mode === 'edit' && section.default),
            ),
            sectionState: this.sectionState,
            itemState: this.itemState,
        };
    }

    protected prepareSections() {
        return [
            ...Object.values(
                CONFIG.COSMERE.sheet.actor.components.actions.sections.static,
            ),
            ...Object.values(
                CONFIG.COSMERE.sheet.actor.components.actions.sections.dynamic,
            ).flatMap((gen) => gen(this.application.actor)),
            MISC_SECTION,
        ].sort(
            (a, b) =>
                (a.sortOrder ?? Number.MAX_VALUE) -
                (b.sortOrder ?? Number.MAX_VALUE),
        );
    }

    protected async prepareSectionsData(
        sections: ItemListSection[],
        items: CosmereItem[],
        searchText: string,
        sort: SortMode,
    ): Promise<ActionListSectionData[]> {
        // Filter items into sections, putting all items that don't fit into a section into a "Misc" section
        const itemsBySectionId = items.reduce(
            (result, item) => {
                const section = sections.find((s) => s.filter(item));
                if (!section) {
                    result['misc-actions'] ??= [];
                    result['misc-actions'].push(item);
                } else {
                    if (!result[section.id]) result[section.id] = [];
                    result[section.id].push(item);
                }

                return result;
            },
            {} as Record<string, CosmereItem[]>,
        );

        // Prepare "Is section empty" data
        this.sections.forEach((section) => {
            this.sectionState[section.id].hasItems =
                itemsBySectionId[section.id] &&
                itemsBySectionId[section.id].length > 0;
        });

        // Prepare sections
        return await Promise.all(
            sections.map(async (section) => {
                // Get items for section, filter by search text, and sort
                let sectionItems = (itemsBySectionId[section.id] ?? []).filter(
                    (i) => i.name.toLowerCase().includes(searchText),
                );

                if (sort === SortMode.Alphabetic) {
                    sectionItems = sectionItems.sort((a, b) =>
                        a.name.compare(b.name),
                    );
                }

                const sectionActions = sectionItems.map((item) =>
                    item.isAction()
                        ? item
                        : item.actions.length === 1
                          ? item.actions[0]
                          : ([item, item.actions] as [
                                CosmereItem,
                                ActionItem[],
                            ]),
                );

                sectionActions.forEach((item) => {
                    if (!Array.isArray(item)) return;

                    if (item[0].id) {
                        if (!(item[0].id in this.itemState)) {
                            this.itemState[item[0].id] = {
                                expanded: false,
                            };
                        }
                    }
                });

                return {
                    ...section,
                    canAddNewItems: !!section.new,
                    createItemTooltip: section.createItemTooltip
                        ? typeof section.createItemTooltip === 'function'
                            ? section.createItemTooltip()
                            : section.createItemTooltip
                        : game.i18n.format(
                              'COSMERE.Actor.Sheet.Actions.NewItem',
                              {
                                  type: game.i18n.localize(
                                      section.itemTypeLabel ??
                                          'COSMERE.Item.Type.Action.label',
                                  ),
                              },
                          ),
                    items: sectionActions,
                    itemData: await this.prepareItemData(
                        sectionActions.flat().flat(),
                    ),
                };
            }),
        );
    }

    protected async prepareItemData(items: CosmereItem[]) {
        return await items.reduce(
            async (prev, item) => ({
                ...(await prev),
                [item.id!]: {
                    ...(item.hasDescription() && item.system.description?.value
                        ? {
                              descriptionHTML:
                                  await foundry.applications.ux.TextEditor.implementation.enrichHTML(
                                      item.system.description.value,
                                      {
                                          relativeTo: item.system.parent,
                                      },
                                  ),
                          }
                        : {}),
                },
            }),
            Promise.resolve({} as Record<string, AdditionalItemData>),
        );
    }

    /* --- Lifecycle --- */

    public _onInitialize(): void {
        if (this.application.isEditable) {
            // Create context menu
            AppContextMenu.create({
                parent: this,
                items: (element) => {
                    console.log('AppContextMenu items callback', { element });

                    // Get item uuid
                    const itemUuid = $(element)
                        .closest('.item[data-item-uuid]')
                        .data('item-uuid') as string;

                    // Get item from loaded actor sheet
                    const item =
                        this.application.actor.getEmbeddedDocumentFromUuid(
                            itemUuid,
                        );

                    if (!(item instanceof CosmereItem)) return [];

                    const menuItems = [];

                    if (item.hasResources() && item.hasRecharge) {
                        menuItems.push(
                            /**
                             * NOTE: This is a TEMPORARY context menu option
                             * until we can handle recharging properly.
                             */
                            {
                                name: 'COSMERE.Item.Activation.Uses.Recharge.Label',
                                icon: 'fa-solid fa-rotate-left',
                                callback: () => {
                                    void item.recharge();
                                },
                            },
                        );
                    }

                    if (!item.isEphemeral) {
                        menuItems.push(
                            {
                                name: 'GENERIC.Button.Edit',
                                icon: 'fa-solid fa-pen-to-square',
                                callback: () => {
                                    void item.sheet?.render(true);
                                },
                            },
                            {
                                name: 'GENERIC.Button.Remove',
                                icon: 'fa-solid fa-trash',
                                callback: () => {
                                    void item.delete();
                                },
                            },
                        );
                    } else {
                        menuItems.push({
                            name: 'COSMERE.Item.Sheet.ActionsList.View',
                            icon: 'fa-solid fa-eye',
                            callback: () => {
                                void item.sheet?.render(true);
                            },
                        });
                    }

                    return menuItems.filter((i) => !!i);
                },
                selectors: ['a[data-action="toggle-actions-controls"]'],
                anchor: 'right',
            });
        }
    }
}

// Register component
ActorActionsListComponent.register('app-actor-actions-list');

export function configure() {
    // Register static sections
    Object.values(STATIC_SECTIONS).forEach((section) => {
        cosmereRPG.api.registerActionListSection({
            ...section,
            source: SYSTEM_ID,
        });
    });

    // Register dynamic sections
    Object.values(DYNAMIC_SECTIONS).forEach((gen) => {
        cosmereRPG.api.registerActionListDynamicSectionGenerator({
            source: SYSTEM_ID,
            id: gen.name,
            generator: gen,
        });
    });
}
