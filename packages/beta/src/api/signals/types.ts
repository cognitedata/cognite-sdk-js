// Copyright 2026 Cognite AS

import type { EpochTimestamp } from '@cognite/sdk';
import type { CogniteExternalId, FilterQuery } from '@cognite/sdk-core';

export type SignalTopicName =
  | 'cognite_integrations'
  | 'cognite_workflows'
  | 'cognite_hosted_extractors'
  | 'cognite_sandbox'
  | 'cognite_comment_notifications';

export type SignalSeverity = 'info' | 'warning' | 'error';

/** A type of CDF resource that can emit signals. */
export interface SignalTopic {
  name: SignalTopicName;
  /** Whether the topic is available across all projects. */
  isGlobal: boolean;
  /** The notification categories the topic can emit. Use them to filter subscriptions. */
  categories: string[];
}

// Sinks

export type SignalSinkType = 'user' | 'email';

export interface SignalEmailSinkCreate {
  type: 'email';
  externalId: CogniteExternalId;
  /** 3 to 255 characters. */
  emailAddress: string;
}

/** The external ID must match a user in the user profiles API. */
export interface SignalUserSinkCreate {
  type: 'user';
  externalId: CogniteExternalId;
}

export type SignalSinkCreate = SignalEmailSinkCreate | SignalUserSinkCreate;

export interface SignalEmailSink {
  type: 'email';
  externalId: CogniteExternalId;
  emailAddress: string;
  createdTime: EpochTimestamp;
  lastUpdatedTime: EpochTimestamp;
}

export interface SignalUserSink {
  type: 'user';
  externalId: CogniteExternalId;
  /** Not set if the user has no e-mail address. */
  emailAddress?: string;
  createdTime: EpochTimestamp;
  lastUpdatedTime: EpochTimestamp;
}

export type SignalSink = SignalEmailSink | SignalUserSink;

export interface SignalEmailSinkId {
  type: 'email';
  externalId: CogniteExternalId;
}

export interface SignalUserSinkId {
  type: 'user';
  externalId: CogniteExternalId;
}

/** The sink of the user making the request. */
export interface SignalCurrentUserSinkId {
  type: 'current_user';
  externalId: CogniteExternalId;
}

/** Identifies an existing sink. */
export type SignalConcreteSinkId = SignalEmailSinkId | SignalUserSinkId;

/** References a sink, including the sink of the current user. */
export type SignalSinkRef = SignalConcreteSinkId | SignalCurrentUserSinkId;

export interface SignalEmailSinkChange {
  type: 'email';
  externalId: CogniteExternalId;
  update: {
    emailAddress?: { set: string };
  };
}

export interface SignalUserSinkChange {
  type: 'user';
  externalId: CogniteExternalId;
  /** User sinks have no updatable fields. */
  update: Record<string, never>;
}

export interface SignalCurrentUserSinkChange {
  type: 'current_user';
  externalId: CogniteExternalId;
  /** The sink of the current user has no updatable fields. */
  update: Record<string, never>;
}

export type SignalSinkChange =
  | SignalEmailSinkChange
  | SignalUserSinkChange
  | SignalCurrentUserSinkChange;

export interface SignalSinkRetrieveParams {
  /** Ignore sinks that are not found. */
  ignoreUnknownIds?: boolean;
}

export interface SignalSinkDeleteParams {
  /** Ignore sinks that are not found. */
  ignoreUnknownIds?: boolean;
}

// Subscriptions

interface SignalSubscriptionFilterBase {
  /** External ID of the resource to receive signals from, in the service the topic refers to. 1 to 512 characters. */
  resource?: string;
  /** Categories of signals to receive. Which exist depends on the topic. */
  category?: string[];
  /** Minimum severity of signals to receive. */
  severity?: SignalSeverity;
}

export interface SignalIntegrationsFilterProperties {
  extractorExternalId?: string;
  extractorVersion?: string;
  /** Must be set if `startTime` or `endTime` is set. */
  taskName?: string;
  startTime?: EpochTimestamp;
  endTime?: EpochTimestamp;
}

export interface SignalHostedExtractorsFilterProperties {
  sourceType?: string;
  sourceExternalId?: string;
  destinationExternalId?: string;
}

export interface SignalSandboxFilterProperties {
  tag?: string;
}

export type SignalIntegrationsSubscriptionFilter =
  SignalSubscriptionFilterBase &
    SignalIntegrationsFilterProperties & { topic: 'cognite_integrations' };

export type SignalWorkflowsSubscriptionFilter = SignalSubscriptionFilterBase & {
  topic: 'cognite_workflows';
};

export type SignalHostedExtractorsSubscriptionFilter =
  SignalSubscriptionFilterBase &
    SignalHostedExtractorsFilterProperties & {
      topic: 'cognite_hosted_extractors';
    };

export type SignalSandboxSubscriptionFilter = SignalSubscriptionFilterBase &
  SignalSandboxFilterProperties & { topic: 'cognite_sandbox' };

export type SignalCommentNotificationsSubscriptionFilter =
  SignalSubscriptionFilterBase & { topic: 'cognite_comment_notifications' };

/**
 * Selects which signals a subscription receives. Omitted fields match signals
 * with any value. The `topic` decides which other fields apply.
 */
export type SignalSubscriptionFilter =
  | SignalIntegrationsSubscriptionFilter
  | SignalWorkflowsSubscriptionFilter
  | SignalHostedExtractorsSubscriptionFilter
  | SignalSandboxSubscriptionFilter
  | SignalCommentNotificationsSubscriptionFilter;

/** The replacement filter for an update. It must fit the topic of the existing subscription, and has no `topic`. */
export type SignalSubscriptionFilterUpdate = SignalSubscriptionFilterBase &
  SignalIntegrationsFilterProperties &
  SignalHostedExtractorsFilterProperties &
  SignalSandboxFilterProperties;

export interface SignalSubscriptionCreate {
  externalId: CogniteExternalId;
  sink: SignalSinkRef;
  filter: SignalSubscriptionFilter;
}

export interface SignalSubscription {
  externalId: CogniteExternalId;
  sink: SignalConcreteSinkId;
  filter: SignalSubscriptionFilter;
  createdTime: EpochTimestamp;
  lastUpdatedTime: EpochTimestamp;
}

export interface SignalSubscriptionChange {
  externalId: CogniteExternalId;
  update: {
    filter: { set: SignalSubscriptionFilterUpdate };
  };
}

export interface SignalSubscriptionDeleteParams {
  /** Ignore subscriptions that are not found. */
  ignoreUnknownIds?: boolean;
}

/** Matches subscriptions with a `null` value in the field. */
export interface SignalFilterIsNull {
  isNull: boolean;
}

/** Matches a subscription that would match the value, or one with no filter on the field. */
export type SignalMatch<T> = T | SignalFilterIsNull;

interface SignalSubscriptionQueryBase {
  resource?: SignalMatch<string>;
  category?: SignalMatch<string>;
  severity?: SignalMatch<SignalSeverity>;
  /** Only subscriptions owned by this sink. */
  sink?: SignalSinkRef;
}

/** Without a topic, subscriptions across all topics match. Metadata needs a topic. */
export type SignalSubscriptionQueryFilter =
  | SignalSubscriptionQueryBase
  | (SignalSubscriptionQueryBase & {
      topic: 'cognite_integrations';
      metadata?: {
        extractorExternalId?: SignalMatch<string>;
        extractorVersion?: SignalMatch<string>;
        taskName?: SignalMatch<string>;
        startTime?: SignalMatch<EpochTimestamp>;
        endTime?: SignalMatch<EpochTimestamp>;
      };
    })
  | (SignalSubscriptionQueryBase & { topic: 'cognite_workflows' })
  | (SignalSubscriptionQueryBase & {
      topic: 'cognite_hosted_extractors';
      metadata?: {
        sourceType?: SignalMatch<string>;
        sourceExternalId?: SignalMatch<string>;
        destinationExternalId?: SignalMatch<string>;
      };
    })
  | (SignalSubscriptionQueryBase & {
      topic: 'cognite_sandbox';
      metadata?: { tag?: SignalMatch<string> };
    })
  | (SignalSubscriptionQueryBase & {
      topic: 'cognite_comment_notifications';
    });

export interface SignalSubscriptionFilterQuery extends FilterQuery {
  filter?: SignalSubscriptionQueryFilter;
}

// Signals

export interface SignalIntegrationMetadata {
  extractorExternalId?: string;
  extractorVersion?: string;
  /** The task the signal is about. */
  taskName?: string;
  startTime?: EpochTimestamp;
  endTime?: EpochTimestamp;
}

export interface SignalWorkflowMetadata {
  executionStartTime?: string;
  executionEndTime?: string;
  triggerAttemptFailTime?: string;
  /** The trigger that failed. */
  triggerExternalId?: string;
}

export interface SignalHostedExtractorsMetadata {
  sourceType?: string;
  sourceExternalId?: string;
  destinationExternalId?: string;
}

export interface SignalSandboxMetadata {
  /** Arbitrary tag that subscriptions can filter on. */
  tag?: string;
  detail?: string;
}

export interface SignalCommentNotificationsMetadata {
  activityName?: string;
  planId?: string;
  canvasId?: string;
  activityExternalId?: string;
  /** Page the comment was written from. */
  sourceUrl?: string;
  /** The author is not e-mailed about their own comment. */
  authorUserIdentifier?: string;
}

/** Topic-specific metadata. The `topic` of the signal says which shape it has. */
export type SignalMetadata =
  | SignalIntegrationMetadata
  | SignalWorkflowMetadata
  | SignalHostedExtractorsMetadata
  | SignalSandboxMetadata
  | SignalCommentNotificationsMetadata;

interface SignalBase {
  sink: SignalSinkRef;
  externalId: CogniteExternalId;
  severity: SignalSeverity;
  /** External ID of the resource the signal is about, in the service the topic refers to. */
  resourceId: string;
  category: string;
  /** A summary or a detailed message. */
  message: string;
  details?: string;
}

export interface SignalIntegration extends SignalBase {
  topic: 'cognite_integrations';
  metadata: SignalIntegrationMetadata;
}

export interface SignalWorkflow extends SignalBase {
  topic: 'cognite_workflows';
  metadata: SignalWorkflowMetadata;
}

export interface SignalHostedExtractors extends SignalBase {
  topic: 'cognite_hosted_extractors';
  metadata: SignalHostedExtractorsMetadata;
}

export interface SignalSandbox extends SignalBase {
  topic: 'cognite_sandbox';
  metadata: SignalSandboxMetadata;
}

export interface SignalCommentNotifications extends SignalBase {
  topic: 'cognite_comment_notifications';
  metadata: SignalCommentNotificationsMetadata;
}

/** Narrow on `topic` to get the matching `metadata` shape. */
export type Signal =
  | SignalIntegration
  | SignalWorkflow
  | SignalHostedExtractors
  | SignalSandbox
  | SignalCommentNotifications;

export interface SignalListQuery extends FilterQuery {
  sink: SignalSinkRef;
  topic?: SignalTopicName;
  /**
   * Up to 1000.
   * @default 100
   */
  limit?: number;
}

export interface SignalSyncRequest {
  sink: SignalSinkRef;
  /** Returned by a previous sync. Omit to start from the beginning. Can be stored and reused. */
  cursor?: string;
  /**
   * Up to 1000.
   * @default 100
   */
  limit?: number;
}

export interface SignalSyncResponse {
  items: Signal[];
  /** Always returned. */
  nextCursor: string;
  /** If true, another sync with the returned cursor returns more right away. */
  moreData: boolean;
}
