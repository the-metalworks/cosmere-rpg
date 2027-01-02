// Constants
import { HOOKS } from '@system/constants/hooks';

export class BaseCosmereChatMessage<
    out SubType extends ChatMessage.SubType = ChatMessage.SubType,
> extends ChatMessage<SubType> {
    /* --- Accessors --- */

    public get description() {
        return this.system.description;
    }

    public get isWhisper() {
        return this.whisper.length > 0;
    }

    public get isGMWhisper() {
        return (
            this.isWhisper &&
            this.whisper
                .map((id) => game.users.get(id!))
                .every((user) => user?.isGM)
        );
    }

    public get isSelfWhisper() {
        return (
            this.isWhisper &&
            this.isAuthor &&
            this.whisper
                .map((id) => game.users.get(id!))
                .every((user) => user?.id === game.userId)
        );
    }

    /* --- Rendering --- */

    public override async renderHTML(
        options?: ChatMessage.RenderHTMLOptions,
    ): Promise<HTMLElement> {
        const html = await super.renderHTML(options);

        if (this.isContentVisible) await this.enrich(html);

        this.activateListeners(html);

        return html;
    }

    protected enrich(html: HTMLElement): Promise<void> {
        if (this.description) {
            $(html).find('.chat-card').prepend(this.description);
        }

        this.enrichMetadata(html);

        return Promise.resolve();
    }

    protected enrichMetadata(html: HTMLElement): void {
        const metadata = $(html).find('.message-metadata');

        const type =
            this.isGMWhisper && this.blind
                ? 'blind-gm'
                : this.isSelfWhisper
                  ? 'self'
                  : this.isGMWhisper
                    ? 'gm'
                    : null;

        if (!type) return;

        const icon =
            type === 'blind-gm'
                ? 'fa-solid fa-eye-slash'
                : type === 'gm'
                  ? 'fa-solid fa-user-secret'
                  : type === 'self'
                    ? 'fa-solid fa-user'
                    : '';
        metadata.prepend(
            `<span class="message-destination"><i class="${icon}"></i></span>`,
        );
    }

    protected activateListeners(html: HTMLElement): void {
        $(html)
            .find('.enricher-link > a')
            .on('click', (event) => event.stopPropagation());

        $(html)
            .find('.collapsible')
            .on('click', (event) => this.onClickCollapsible(event));
    }

    /* --- Handlers --- */

    /**
     * Handles collapsible sections expansion on click event.
     * @param {JQuery.ClickEvent} event  The triggering event.
     */
    protected onClickCollapsible(event: JQuery.ClickEvent) {
        const directTarget = event.target as HTMLElement;

        if (
            directTarget.hasAttribute('data-link') ||
            directTarget.classList.contains('inline-roll')
        ) {
            return;
        }

        event.stopPropagation();
        const target = event.currentTarget as HTMLElement;
        target?.classList.toggle('expanded');
    }

    /**
     * Call interaction hook
     * @param event
     * @private
     */
    protected onInteraction(event: JQuery.Event): boolean {
        /**
         * Hook: chatMessageInteract
         *
         * Pass message and triggering event
         */
        return Hooks.call(HOOKS.MESSAGE_INTERACTED, this, event);
    }

    /* --- Modifiers --- */

    /**
     * Listen for shift key being pressed to show the chat message "delete" icon, or released (or focus lost) to hide it.
     */
    public static activateListeners() {
        window.addEventListener(
            'keydown',
            () => this.toggleModifiers({ releaseAll: false }),
            { passive: true },
        );
        window.addEventListener(
            'keyup',
            () => this.toggleModifiers({ releaseAll: false }),
            { passive: true },
        );
        window.addEventListener(
            'blur',
            () => this.toggleModifiers({ releaseAll: true }),
            { passive: true },
        );
    }

    /**
     * Toggles attributes on the chatlog based on which modifier keys are being held.
     * @param {object} [options]
     * @param {boolean} [options.releaseAll=false]  Force all modifiers to be considered released.
     */
    private static toggleModifiers({
        releaseAll = false,
    }: {
        releaseAll?: boolean;
    }) {
        const MODIFIER_KEYS = (
            foundry.helpers?.interaction?.KeyboardManager ?? KeyboardManager
        ).MODIFIER_KEYS;
        document
            .querySelectorAll('.chat-sidebar > ol, #chat .chat-scroll > ol')
            .forEach((chatlog) => {
                const chatlogHTML = chatlog as HTMLElement;
                for (const key of Object.values(MODIFIER_KEYS)) {
                    if (game.keyboard.isModifierActive(key) && !releaseAll)
                        chatlogHTML.dataset[`modifier${key}`] = '';
                    else delete chatlogHTML.dataset[`modifier${key}`];
                }
            });
    }
}
