// Copyright 2025 Cognite AS

import type { CreatedTime } from '../../types';
import type {
  CreateStreamSettings,
  StreamRequestItem,
  StreamResponseItem,
  StreamResponseItemSettings,
} from './types.gen';

/**
 * Stream write - the input type for creating a stream
 */
export interface StreamWrite extends StreamRequestItem {}

/**
 * Settings for creating a stream
 */
export interface StreamCreateSettings extends CreateStreamSettings {}

/**
 * A stream - target for high volume data ingestion
 */
export interface Stream
  extends Omit<StreamResponseItem, 'createdTime'>,
    CreatedTime {}

/**
 * Stream settings returned from the API
 */
export interface StreamSettings extends StreamResponseItemSettings {}

/**
 * Parameters for retrieving a stream
 */
export interface StreamRetrieveParams {
  /**
   * Stream identifier
   */
  externalId: string;
  /**
   * If set to true, usage statistics will be returned together with stream settings
   */
  includeStatistics?: boolean;
}
