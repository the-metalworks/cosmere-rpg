import { CosmereItem } from '@system/documents/item';

import { AnyMutableObject } from '@system/types/utils';

// Constants
import { TEMPLATES, renderSystemTemplate } from '@system/utils/templates';
const ITEM_EMBED_TEMPLATES: Record<string, string | undefined> = {
    talent: TEMPLATES.ITEM_TALENT_EMBED,
    action: TEMPLATES.ITEM_ACTION_EMBED,
    path: TEMPLATES.ITEM_PATH_EMBED,
    ancestry: TEMPLATES.ITEM_ANCESTRY_EMBED,
};

const HEADING_TAGS: string[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const DEFAULT_HEADING_TAG = 'h3';

export async function buildEmbedHTML(
    item: CosmereItem,
    config: TextEditor.DocumentHTMLEmbedConfig & AnyMutableObject,
    options?: TextEditor.EnrichmentOptions,
): Promise<HTMLElement | HTMLCollection | null> {
    // Create the link data string
    const linkDataStr = getLinkDataStr(item);

    // Enrich the description
    let description = null;
    if (item.hasDescription())
        description =
            await foundry.applications.ux.TextEditor.implementation.enrichHTML(
                item.system.description?.value ??
                    item.system.description?.short ??
                    '',
                {
                    relativeTo: options?.relativeTo,
                    documents: options?.documents,
                    links: options?.links,
                    rollData: options?.rollData,
                    rolls: options?.rolls,
                    secrets: options?.secrets,
                },
            );

    config.heading ??= true;
    config.prependLabel = config.heading
        ? false
        : (config.prependLabel ?? true);

    const headingTag =
        config.values?.find((v) => HEADING_TAGS.includes(v)) ??
        DEFAULT_HEADING_TAG;

    // Get the template
    const hbsTemplate =
        ITEM_EMBED_TEMPLATES[item.type] ?? TEMPLATES.ITEM_GENERIC_EMBED;

    // Render template
    const html = await renderSystemTemplate(hbsTemplate, {
        item,
        config,
        options,
        linkDataStr,
        description,
        headingTag,
    });

    // Get elements
    const template = document.createElement('template');
    template.innerHTML = html;
    return template.content.children;
}

export function createInlineEmbed(
    item: CosmereItem,
    content: HTMLElement | HTMLCollection,
    config: TextEditor.DocumentHTMLEmbedConfig,
    options?: TextEditor.EnrichmentOptions,
): Promise<foundry.applications.elements.HTMLDocumentEmbedElement | null> {
    const section = document.createElement('section');
    if (content instanceof HTMLCollection) section.append(...content);
    else section.append(content);

    section.classList.add('item-embed', item.type);

    // Parse the uuid
    const { id, uuid, collection } = foundry.utils.parseUuid(item.uuid!)!;

    // Set attributes
    section.setAttribute('draggable', 'true');
    section.setAttribute('data-link', '');
    section.dataset.uuid = uuid;
    section.dataset.id = id;
    section.dataset.type = item.documentName;

    if (
        collection instanceof foundry.documents.collections.CompendiumCollection
    )
        section.dataset.pack = collection.collection;

    return Promise.resolve(
        section as foundry.applications.elements.HTMLDocumentEmbedElement,
    );
}

export function getLinkDataStr(
    item: Item.Implementation,
    dataset?: Record<string, string>,
): string {
    // Generate content link
    const link = item.toAnchor({ dataset });

    // Get the dataset
    const outputDataset = link.dataset;

    // Create data string
    return Object.entries(outputDataset)
        .map(([key, value]) => `data-${key}="${value}"`)
        .join(' ');
}

export default {
    buildEmbedHTML,
    createInlineEmbed,
    getLinkDataStr,
};
