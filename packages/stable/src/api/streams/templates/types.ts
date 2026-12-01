// Copyright 2026 Cognite AS

import type {
  StreamTemplateLimit,
  StreamTemplateResponseItem,
} from '../types.gen';

/**
 * A stream template available in the project
 */
export interface StreamTemplate extends StreamTemplateResponseItem {}

/**
 * Limits and lifecycle settings of a stream template
 */
export type StreamTemplateSettings = StreamTemplateResponseItem['settings'];

/**
 * A single limit or lifecycle setting of a stream template
 */
export interface StreamTemplateSetting extends StreamTemplateLimit {}
