import { ChatMessageType, Resource } from '@system/types/cosmere';

// Base class
import { BaseCosmereChatMessage } from './base';

export class DamageNotificationChatMessage extends BaseCosmereChatMessage<ChatMessageType.DamageNotification> {
    /* --- Rendering --- */

    public override async enrich(html: HTMLElement) {
        // Base chat message enrich
        await super.enrich(html);

        const damageTakenSection = $(html)
            .find('.chat-card-section.damage-taken')
            .get(0);
        if (!damageTakenSection) return;

        this.enrichDamageTaken(damageTakenSection);
    }

    protected enrichDamageTaken(html: HTMLElement) {
        if (!$(html).hasClass('damage-taken')) return;

        if ((game.user.isGM || this.isAuthor) && !this.system.undone) {
            $(html)
                .find('.icon.clickable')
                .on('click', async (event) => {
                    await this.onClickUndoDamage(event);
                });
        } else {
            $(html).find('.icon.clickable').remove();

            if (this.system.undone) {
                $(html).find('.title').addClass('undone');
            }
        }

        // const immunitiesTooltip = document.createElement('div');
        // immunitiesTooltip.classList.add('immunity-tooltip');
        // immunitiesTooltip.innerHTML = `
        //     <span>${game.i18n?.localize('COSMERE.Actor.Statistics.Immunities')}</span>
        //     ${immunityList
        //         .map(
        //             ([damageType, amount]) => `
        //         <div class="immunity">
        //             <i class="fas fa-shield"></i>
        //             <span>${game.i18n.localize(CONFIG.COSMERE.damageTypes[damageType].label)} ${amount}</span>
        //         </div>
        //         `,
        //         )
        //         .join('')}`;
        // $(html).find('.immunity-total').on('mouseover', (event) => {
        //     game.tooltip?.activate(event.target, {
        //         content: immunitiesTooltip,
        //     });
        // });
    }

    /* --- Handlers --- */

    /**
     * Handle clicking the "undo damage" button
     * @param {JQuery.ClickEvent} event The triggering event.
     * @returns
     */
    protected async onClickUndoDamage(event: JQuery.ClickEvent) {
        event.preventDefault();
        event.stopPropagation();

        // Handle interaction hook
        if (this.onInteraction(event) === false) return;

        const button = event.currentTarget as HTMLElement;
        const targetUuid = button.dataset.targetuuid;
        const preDmgHealth = parseInt(button.dataset.predmghealth!);
        const damageTaken = parseInt(button.dataset.damagetaken!);

        const actor = await fromUuid<Actor.Implementation>(targetUuid);
        if (!actor) return;

        await actor.update({
            system: {
                resources: {
                    hea: {
                        value:
                            actor.system.resources[Resource.Health].value +
                            (preDmgHealth > damageTaken
                                ? damageTaken
                                : preDmgHealth),
                    },
                },
            },
        });

        await this.update({
            system: {
                undone: true,
            },
        });
    }
}
