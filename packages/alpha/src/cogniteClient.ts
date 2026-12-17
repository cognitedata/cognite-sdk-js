// Copyright 2020 Cognite AS
import { CogniteClient as CogniteClientStable } from '@cognite/sdk';
import { accessApi } from '@cognite/sdk-core';
import { version } from '../package.json';
import { AgentChatAPI } from './api/agents/chat/agentChatApi';
import { DataDomainsAPI } from './api/dataDomains/dataDomainsApi';
import { LimitsAPI } from './api/limits/limitsApi';
import { MeteringAPI } from './api/metering/meteringApi';
import { RawProfilerAPI } from './api/rawProfiler/rawProfilerApi';
import { SimulatorsAPI } from './api/simulators/simulatorsApi';
import { TransformationsExternalDataAPI } from './api/transformations/transformationsExternalDataApi';
import { WorkflowExecutionsAPI } from './api/workflows/workflowExecutionsApi';
import { WorkflowTriggersAPI } from './api/workflows/workflowTriggersApi';
import { WorkflowVersionsAPI } from './api/workflows/workflowVersionsApi';
import { WorkflowsAPI } from './api/workflows/workflowsApi';

export default class CogniteClientAlpha extends CogniteClientStable {
  private simulatorsApi?: SimulatorsAPI;
  private limitsApi?: LimitsAPI;
  private meteringApi?: MeteringAPI;
  private workflowsAlphaApi?: WorkflowsAPI;
  private workflowVersionsApi?: WorkflowVersionsAPI;
  private workflowExecutionsApi?: WorkflowExecutionsAPI;
  private workflowTriggersApi?: WorkflowTriggersAPI;
  private transformationsExternalDataApi?: TransformationsExternalDataAPI;
  private dataDomainsApi?: DataDomainsAPI;
  private agentChatApi?: AgentChatAPI;
  private rawProfilerApi?: RawProfilerAPI;

  public get limits() {
    return accessApi(this.limitsApi);
  }

  public get metering() {
    return accessApi(this.meteringApi);
  }

  public get simulators() {
    return accessApi(this.simulatorsApi);
  }

  /**
   * The stable workflows API, with alpha-only fields such as
   * `dataDomainExternalId` added to its types.
   */
  public override get workflows(): WorkflowsAPI {
    return accessApi(this.workflowsAlphaApi);
  }

  /**
   * @deprecated Use `client.workflows.versions` instead.
   */
  public get workflowVersions() {
    return accessApi(this.workflowVersionsApi);
  }

  /**
   * @deprecated Use `client.workflows.executions` instead.
   */
  public get workflowExecutions() {
    return accessApi(this.workflowExecutionsApi);
  }

  /**
   * @deprecated Use `client.workflows.triggers` instead.
   */
  public get workflowTriggers() {
    return accessApi(this.workflowTriggersApi);
  }

  public get transformationsExternalData() {
    return accessApi(this.transformationsExternalDataApi);
  }

  public get dataDomains() {
    return accessApi(this.dataDomainsApi);
  }

  /**
   * Streaming chat with Atlas AI agents.
   *
   * Alpha: backed by an internal endpoint that may change without notice.
   */
  public get agentChat() {
    return accessApi(this.agentChatApi);
  }

  public get rawProfiler() {
    return accessApi(this.rawProfilerApi);
  }

  protected initAPIs() {
    super.initAPIs();

    this.httpClient.setDefaultHeader('cdf-version', '20230101-alpha');

    this.simulatorsApi = this.apiFactory(SimulatorsAPI, 'simulators');
    this.limitsApi = this.apiFactory(LimitsAPI, 'limits');
    this.meteringApi = this.apiFactory(MeteringAPI, 'metering');
    this.workflowsAlphaApi = this.apiFactory(WorkflowsAPI, 'workflows');
    this.workflowVersionsApi = this.apiFactory(
      WorkflowVersionsAPI,
      'workflows/versions'
    );
    this.workflowTriggersApi = this.apiFactory(
      WorkflowTriggersAPI,
      'workflows/triggers'
    );
    this.transformationsExternalDataApi = this.apiFactory(
      TransformationsExternalDataAPI,
      'transformations/externaldata'
    );
    this.dataDomainsApi = this.apiFactory(DataDomainsAPI, 'datadomains');
    this.agentChatApi = new AgentChatAPI(this);
    this.rawProfilerApi = this.apiFactory(RawProfilerAPI, 'profiler/raw');
    this.workflowExecutionsApi = new WorkflowExecutionsAPI(
      `${this.projectUrl}/workflows/executions`,
      `${this.projectUrl}/workflows`,
      this.httpClient,
      this.metadataMap
    );
  }

  protected get version() {
    return `${version}-alpha`;
  }
}
