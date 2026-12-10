// Copyright 2026 Cognite AS

import { BaseResourceAPI, type ItemsWrapper } from '@cognite/sdk-core';
import type { SignalTopic } from './types';

export class SignalTopicsAPI extends BaseResourceAPI<SignalTopic> {
  /**
   * [List topics](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/listSignalTopics)
   *
   * Each topic is a type of CDF resource that can emit signals. The response
   * has no cursor.
   *
   * ```js
   * const topics = await client.signals.topics.list();
   * ```
   */
  public list = async (): Promise<SignalTopic[]> => {
    const response = await this.get<ItemsWrapper<SignalTopic[]>>(this.url());
    return this.addToMapAndReturn(response.data.items, response);
  };
}
