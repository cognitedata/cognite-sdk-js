// Copyright 2026 Cognite AS

import type { EpochTimestamp } from '@cognite/sdk';
import type { CogniteExternalId } from '@cognite/sdk-core';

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
