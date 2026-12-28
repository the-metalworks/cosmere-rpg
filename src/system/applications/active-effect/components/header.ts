import { CosmereItem } from '@system/documents/item';
import { ConstructorOf } from '@system/types/utils';
import { SYSTEM_ID } from '@src/system/constants';
import { TEMPLATES } from '@src/system/utils/templates';

// Component imports
import { HandlebarsApplicationComponent } from '@system/applications/component-system';
import {
    BaseActiveEffectConfig,
    BaseActiveEffectRenderContext,
} from '../active-effect-config';

export class ActiveEffectHeaderComponent extends HandlebarsApplicationComponent<
    // typeof BaseItemSheet
    // TODO: Resolve typing issues
    // NOTE: Use any as workaround for foundry-vtt-types issues
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    any
> {
    static TEMPLATE = `${TEMPLATES.DIRECTORY}${TEMPLATES.ACTIVE_EFFECT_BASE_HEADER}`;

    /**
     * NOTE: Unbound methods is the standard for defining actions
     * within ApplicationV2
     */
    /* eslint-disable @typescript-eslint/unbound-method */
    static ACTIONS = {
        'edit-image': this.onEditImg,
    };
    /* eslint-enable @typescript-eslint/unbound-method */

    /* --- Actions --- */
    private static onEditImg(this: ActiveEffectHeaderComponent) {
        if (!this.application.isEditable) return;

        void new foundry.applications.apps.FilePicker.implementation({
            current: this.application.effect.img!,
            type: 'image',
            callback: (path) => {
                void this.application.effect.update({
                    img: path,
                });
            },
        }).browse();
    }

    /* --- Context --- */

    public _prepareContext(
        params: never,
        context: BaseActiveEffectRenderContext,
    ) {
        return Promise.resolve({
            ...context,
        });
    }
}

// Register the component
ActiveEffectHeaderComponent.register('app-active-effect-header');
