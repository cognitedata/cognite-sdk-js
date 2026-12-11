// Copyright 2026 Cognite AS

import type { CDFHttpClient, MetadataMap } from '@cognite/sdk-core';
import { SignalSinksAPI } from './signalSinksApi';
import { SignalTopicsAPI } from './signalTopicsApi';

/**
 * [Signals](https://api-docs.cognite.com/20230101-beta/tag/Signals):
 * notifications that something happened in a CDF process, delivered to sinks
 * through subscriptions.
 */
export class SignalsAPI {
  private readonly sinksApi: SignalSinksAPI;
  private readonly topicsApi: SignalTopicsAPI;

  /** @hidden */
  constructor(resourcePath: string, ...args: [CDFHttpClient, MetadataMap]) {
    this.sinksApi = new SignalSinksAPI(`${resourcePath}/sinks`, ...args);
    this.topicsApi = new SignalTopicsAPI(`${resourcePath}/topics`, ...args);
  }

  /** Destinations signals are delivered to: an e-mail address or a user. */
  public get sinks() {
    return this.sinksApi;
  }

  /** The types of CDF resource that can emit signals. */
  public get topics() {
    return this.topicsApi;
  }
}
