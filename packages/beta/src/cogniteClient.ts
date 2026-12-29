// Copyright 2020 Cognite AS

import { CogniteClient as CogniteClientStable } from '@cognite/sdk';
import { accessApi } from '@cognite/sdk-core';
import { AlertsAPI } from './api/alerts/alertsApi';
import { IntegrationsAPI } from './api/integrations/integrationsApi';
import { MonitoringTasksAPI } from './api/monitoringTasks/monitoringTasksApi';
import { SignalsAPI } from './api/signals/signalsApi';
import { TransformationsExternalDataAPI } from './api/transformations/transformationsExternalDataApi';

// Replaced at build time by the `define` option in vite.config.js.
declare const __PACKAGE_VERSION__: string;
const version = __PACKAGE_VERSION__;

class CogniteClientCleaned extends CogniteClientStable {
  // Remove type restrictions
}

/**
 * SDK client (beta)
 *
 * For smooth transition between stable sdk and beta, you may create an alias
 * `"@cognite/sdk": "@cognite/sdk-beta@^<version>"` in `package.json`
 * The beta SDK exports the client with the same name as stable, meaning you don't need to change any imports.
 * ```js
 * import { CogniteClient } from '@cognite/sdk';
 *
 * const client = new CogniteClient({ appId: 'YOUR APPLICATION NAME' });
 *
 * // can also specify a base URL
 * const client = new CogniteClient({ ..., baseUrl: 'https://greenfield.cognitedata.com' });
 * ```
 *
 * @param options Client options
 */
export default class CogniteClient extends CogniteClientCleaned {
  private declare alertsApi?: AlertsAPI;
  private declare integrationsApi?: IntegrationsAPI;
  private declare monitoringTasksApi?: MonitoringTasksAPI;
  private declare signalsApi?: SignalsAPI;
  private declare transformationsExternalDataApi?: TransformationsExternalDataAPI;

  public get alerts() {
    return accessApi(this.alertsApi);
  }
  public get files() {
    return accessApi(this.filesApi);
  }

  public get integrations() {
    return accessApi(this.integrationsApi);
  }

  public get monitoringTasks() {
    return accessApi(this.monitoringTasksApi);
  }

  public get signals() {
    return accessApi(this.signalsApi);
  }

  public get transformationsExternalData() {
    return accessApi(this.transformationsExternalDataApi);
  }

  protected get version() {
    return `${version}-beta`;
  }

  protected initAPIs() {
    super.initAPIs();

    this.httpClient.setDefaultHeader('cdf-version', 'beta');

    this.alertsApi = this.apiFactory(AlertsAPI, 'alerts');
    this.integrationsApi = this.apiFactory(IntegrationsAPI, 'integrations');
    this.monitoringTasksApi = this.apiFactory(
      MonitoringTasksAPI,
      'monitoringtasks'
    );
    this.signalsApi = this.apiFactory(SignalsAPI, 'processes/signals');
    this.transformationsExternalDataApi = this.apiFactory(
      TransformationsExternalDataAPI,
      'transformations/externaldata'
    );
  }
}
