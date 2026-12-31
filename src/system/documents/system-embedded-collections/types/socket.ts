import { AnyMutableObject } from '@league-of-foundry-developers/foundry-vtt-types/utils';

export type DatabaseCRUDAction = Exclude<
    foundry.abstract.DatabaseBackend.DatabaseAction,
    'get'
>;

export interface DocumentSocketRequest<
    DatabaseAction extends foundry.abstract.DatabaseBackend.DatabaseAction =
        foundry.abstract.DatabaseBackend.DatabaseAction,
> extends foundry.abstract.types.DocumentSocketRequest<DatabaseAction> {
    type: foundry.abstract.Document.Type;
    operation: foundry.abstract.types.DocumentSocketRequest<DatabaseAction>['operation'] & {
        id: string;
        action: DatabaseAction;
        queue?: boolean;
        recursive?: boolean;
        isHierarchical?: boolean;
    };
}

export interface SocketResponse extends Omit<
    foundry.helpers.SocketInterface.SocketResponse,
    'request'
> {
    action: foundry.abstract.DatabaseBackend.DatabaseAction;
    broadcast?: boolean;
    operation: Omit<
        foundry.abstract.DatabaseBackend.DatabaseOperation,
        'data' | 'updates' | 'ids'
    > & {
        id: string;
        action: foundry.abstract.DatabaseBackend.DatabaseAction;
        modifiedTime: number;
        render?: boolean;
        renderSheet?: boolean;
        diff?: boolean;
        recursive?: boolean;
        isSystemEmbeddedCollectionOperation?: boolean;
        sourceRequest?: DocumentSocketRequest;
        targets?: { id: string; uuid: string }[];
        hierarchy?: {
            documentName: foundry.abstract.Document.Type;
            id: string;
        }[];
        queue?: boolean;
        isHierarchical?: boolean;
    };
    type: foundry.abstract.Document.Type;
    result: AnyMutableObject[] | string[];
}

export interface SocketResponseBatch extends Omit<
    foundry.helpers.SocketInterface.SocketResponse,
    'request'
> {
    results: SocketResponse[];
}
