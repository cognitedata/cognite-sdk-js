// Copyright 2020 Cognite AS
import { CogniteClient as CogniteClientStable } from '@cognite/sdk';
import { accessApi } from '@cognite/sdk-core';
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

// Replaced at build time by the `define` option in vite.config.js.
declare const __PACKAGE_VERSION__: string;
const version = __PACKAGE_VERSION__;

export default class CogniteClientAlpha extends CogniteClientStable {
  private declare simulatorsApi?: SimulatorsAPI;
  private declare limitsApi?: LimitsAPI;
  private declare meteringApi?: MeteringAPI;
  private declare workflowsAlphaApi?: WorkflowsAPI;
  private declare workflowVersionsApi?: WorkflowVersionsAPI;
  private declare workflowExecutionsApi?: WorkflowExecutionsAPI;
  private declare workflowTriggersApi?: WorkflowTriggersAPI;
  private declare transformationsExternalDataApi?: TransformationsExternalDataAPI;
  private declare dataDomainsApi?: DataDomainsAPI;
  private declare rawProfilerApi?: RawProfilerAPI;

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
