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
import { SYSTEM_ID } from '@system/constants';
import { TEMPLATES } from '@system/utils/templates';
import { attachActionVisibilityListeners } from '@system/applications/utils';

export class EffectActionsListComponent extends HandlebarsApplicationComponent<
    // TODO: resolve typing issues
    //@ts-expect-error Workaround for foundry-vtt-types issues
    typeof BaseActiveEffectConfig
> {
    static TEMPLATE = `systems/${SYSTEM_ID}/templates/${TEMPLATES.ITEM_ACTIONS_LIST}`;

    /**
     * NOTE: Unbound methods is the standard for defining actions and forms
     * within ApplicationV2
     */
    /* eslint-disable @typescript-eslint/unbound-method */
    static readonly ACTIONS = {
        'create-action': this.onCreateAction,
        'edit-action': this.onEditAction,
        'delete-action': this.onDeleteAction,
        'view-action': this.onViewAction,
    };
    /* eslint-enable @typescript-eslint/unbound-method */
    protected override _onAttachListeners(): void {
        attachActionVisibilityListeners(this.element!, this.effect);
    }

    /* --- Accessors --- */

    public get effect(): CosmereActiveEffect {
        return this.application.effect;
    }

    /* --- Actions --- */

    private static async onCreateAction(this: EffectActionsListComponent) {
        const action = await Item.create(
            {
                type: ItemType.Action,
                name: game.i18n.localize(
                    'COSMERE.Item.Sheet.ActionsList.NewAction.Name',
                ),
                img: this.effect.img,
            },
            // @ts-expect-error foundry-vtt-types doesn't correctly resolve the Item.Parent type for the operation's parent property
            { parent: this.effect },
        );

        void action?.sheet?.render(true);
        void this.render();
    }

    private static onEditAction(
        this: EffectActionsListComponent,
        event: Event,
    ) {
        // Get id
        const id = $(event.target!).closest('.action[data-id]').data('id') as
            string | undefined;
        if (!id) return;

        // Get action
        const action = this.effect.items.get(id);
        if (!action) return;

        void action.sheet?.render(true);
    }

    private static onDeleteAction(
        this: EffectActionsListComponent,
        event: Event,
    ) {
        // Get id
        const id = $(event.target!).closest('.action[data-id]').data('id') as
            string | undefined;
        if (!id) return;

        // Get action
        const action = this.effect.items.get(id);
        if (!action) return;

        void action.deleteDialog();
    }

    private static onViewAction(
        this: EffectActionsListComponent,
        event: Event,
    ) {
        // Get id
        const id = $(event.target!).closest('.action[data-id]').data('id') as
            string | undefined;
        if (!id) return;

        // Get action
        const action = this.effect.items.get(id);
        if (!action) return;

        void action.sheet?.render({ force: true, editable: false });
    }

    /* --- Context --- */

    public _prepareContext(
        params: never,
        context: BaseActiveEffectRenderContext,
    ) {
        return Promise.resolve({
            ...context,
            actions: this.effect.actions,
        });
    }
}

EffectActionsListComponent.register('app-effect-actions-list');
