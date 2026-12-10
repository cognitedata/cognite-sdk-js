// Copyright 2026 Cognite AS

import type { IgnoreUnknownIds } from '@cognite/sdk';
import type {
  CDFHttpClient,
  CursorAndAsyncIterator,
  ExternalId,
  FilterQuery,
  MetadataMap,
} from '@cognite/sdk-core';
import { IntegrationActionsAPI } from './integrationActionsApi';
import { IntegrationConfigAPI } from './integrationConfigApi';
import { IntegrationErrorsAPI } from './integrationErrorsApi';
import { IntegrationResourceAPI } from './integrationResourceApi';
import { IntegrationTasksAPI } from './integrationTasksApi';
import type {
  Integration,
  IntegrationChange,
  IntegrationCheckin,
  IntegrationCheckinResponse,
  IntegrationCreate,
  IntegrationStartup,
} from './types';

export class IntegrationsAPI extends IntegrationResourceAPI<Integration> {
  private readonly tasksApi: IntegrationTasksAPI;
  private readonly actionsApi: IntegrationActionsAPI;
  private readonly configApi: IntegrationConfigAPI;
  private readonly errorsApi: IntegrationErrorsAPI;

  /** @hidden */
  constructor(resourcePath: string, ...args: [CDFHttpClient, MetadataMap]) {
    super(resourcePath, ...args);
    this.tasksApi = new IntegrationTasksAPI(resourcePath, ...args);
    this.actionsApi = new IntegrationActionsAPI(
      `${resourcePath}/actions`,
      ...args
    );
    this.configApi = new IntegrationConfigAPI(
      `${resourcePath}/config`,
      ...args
    );
    this.errorsApi = new IntegrationErrorsAPI(
      `${resourcePath}/errors`,
      ...args
    );
  }

  /** Task history and incremental sync. */
  public get tasks() {
    return this.tasksApi;
  }

  /** Remote actions, such as starting or stopping a task. */
  public get actions() {
    return this.actionsApi;
  }

  /** Versioned configuration revisions. */
  public get config() {
    return this.configApi;
  }

  /** Errors reported by integration tasks. */
  public get errors() {
    return this.errorsApi;
  }

  /**
   * [Create integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/create_integrations)
   *
   * Up to 20 integrations per request.
   *
   * ```js
   * const integrations = await client.integrations.create([
   *   {
   *     externalId: 'my-integration',
   *     extractor: { externalId: 'cognite-opcua', version: '1.2.3' },
   *   },
   * ]);
   * ```
   */
  public create = (items: IntegrationCreate[]): Promise<Integration[]> => {
    return this.createInChunks(items);
  };

  /**
   * [List integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/list_integrations)
   *
   * ```js
   * const integrations = await client.integrations
   *   .list()
   *   .autoPagingToArray({ limit: Infinity });
   * ```
   */
  public list = (query?: FilterQuery): CursorAndAsyncIterator<Integration> => {
    return this.listEndpoint(this.callListEndpointWithGet, query);
  };

  /**
   * [Retrieve integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/retrieve_integrations)
   *
   * ```js
   * const integrations = await client.integrations.retrieve([
   *   { externalId: 'my-integration' },
   * ]);
   * ```
   */
  public retrieve = (
    ids: ExternalId[],
    params?: IgnoreUnknownIds
  ): Promise<Integration[]> => {
    return this.retrieveInChunks(ids, params);
  };

  /**
   * [Update integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/update_integrations)
   *
   * Up to 20 integrations per request.
   *
   * ```js
   * const integrations = await client.integrations.update([
   *   {
   *     externalId: 'my-integration',
   *     update: { name: { set: 'My integration' }, description: { setNull: true } },
   *   },
   * ]);
   * ```
   */
  public update = (changes: IntegrationChange[]): Promise<Integration[]> => {
    return this.updateInChunks(changes);
  };

  /**
   * [Delete integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/delete_integrations)
   *
   * Task and error history can't be retrieved after deletion.
   *
   * ```js
   * await client.integrations.delete([{ externalId: 'my-integration' }], {
   *   ignoreUnknownIds: true,
   * });
   * ```
   */
  public delete = (
    ids: ExternalId[],
    params?: IgnoreUnknownIds
  ): Promise<object> => {
    return this.deleteInChunks(ids, params);
  };

  /**
   * [Report extractor info](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/integration_startup)
   *
   * For extractors: report that the extractor started. This closes any
   * running tasks with an error. Needs the `integrationsAcl:USE` capability.
   *
   * ```js
   * const response = await client.integrations.startup({
   *   externalId: 'my-integration',
   *   extractor: { externalId: 'my-extractor', version: '1.0.0' },
   *   activeConfigRevision: 'local',
   * });
   * ```
   */
  public startup = async (
    request: IntegrationStartup
  ): Promise<IntegrationCheckinResponse> => {
    const response = await this.post<IntegrationCheckinResponse>(
      this.url('startup'),
      { data: request }
    );
    return this.addToMapAndReturn(response.data, response);
  };

  /**
   * [Check in](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/integration_checkin)
   *
   * For extractors: call periodically to show the extractor is alive and to
   * report task events, errors and action updates. Needs the
   * `integrationsAcl:USE` capability.
   *
   * ```js
   * const { pendingActions } = await client.integrations.checkin({
   *   externalId: 'my-integration',
   *   taskEvents: [{ type: 'started', name: 'my-task', timestamp: Date.now() }],
   * });
   * ```
   */
  public checkin = async (
    request: IntegrationCheckin
  ): Promise<IntegrationCheckinResponse> => {
    const response = await this.post<IntegrationCheckinResponse>(
      this.url('checkin'),
      { data: request }
    );
    return this.addToMapAndReturn(response.data, response);
  };
}
