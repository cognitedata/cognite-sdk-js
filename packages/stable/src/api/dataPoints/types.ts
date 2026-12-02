// Copyright 2026 Cognite AS

import type {
  CogniteExternalId,
  CogniteInstanceId,
  Cursor,
  ExternalId,
  InstanceId,
  InternalId,
  Limit,
} from '@cognite/sdk-core';
import type {
  DatapointInfo,
  IgnoreUnknownIds,
  Timestamp,
} from '../../types/common';
import type { TimeSeriesType } from '../timeSeries/types';

// =====================================================
// Aggregate function type
// =====================================================

export type Aggregate =
  | 'average'
  | 'max'
  | 'min'
  | 'count'
  | 'sum'
  | 'interpolation'
  | 'stepInterpolation'
  | 'totalVariation'
  | 'continuousVariance'
  | 'discreteVariance'
  | 'maxDatapoint'
  | 'minDatapoint'
  | 'countGood'
  | 'countUncertain'
  | 'countBad'
  | 'durationGood'
  | 'durationUncertain'
  | 'durationBad'
  | 'stateCount'
  | 'stateDuration'
  | 'stateTransitions';

// =====================================================
// Data point status types
// =====================================================

/**
 * Status code for a data point, following OPC UA conventions.
 * Either `code` or `symbol` is required; if both are set they must be consistent.
 * @see https://docs.cognite.com/dev/concepts/reference/status_codes
 */
export interface DatapointStatus {
  /** Numeric status code (e.g. 0 for Good, 2147483648 for Bad) */
  code: number;
  /** Status symbol name (e.g. 'Good', 'Uncertain', 'Bad') */
  symbol: string;
}

/**
 * Status code to write with a data point. Set `code`, `symbol`, or both (they must be consistent).
 */
export type DatapointStatusWrite =
  | { code: number; symbol?: string }
  | { code?: number; symbol: string };

// =====================================================
// Data point value types
// =====================================================

/**
 * The timestamp and value of a min/max data point aggregate.
 */
export interface DatapointExtremum {
  timestamp: Date;
  value: number;
  status?: DatapointStatus;
}

/**
 * Aggregates available for numeric, string and state time series.
 */
export interface CommonDatapointAggregate extends DatapointInfo {
  count?: number;
  countGood?: number;
  countUncertain?: number;
  countBad?: number;
  /** Duration in milliseconds with Good status */
  durationGood?: number;
  /** Duration in milliseconds with Uncertain status */
  durationUncertain?: number;
  /** Duration in milliseconds with Bad status */
  durationBad?: number;
}

/**
 * Aggregates of a numeric time series.
 */
export interface DatapointAggregate extends CommonDatapointAggregate {
  average?: number;
  max?: number;
  min?: number;
  count?: number;
  sum?: number;
  interpolation?: number;
  stepInterpolation?: number;
  continuousVariance?: number;
  discreteVariance?: number;
  totalVariation?: number;
  maxDatapoint?: DatapointExtremum;
  minDatapoint?: DatapointExtremum;
}

/**
 * Aggregates of a string time series.
 */
export interface StringDatapointAggregate extends CommonDatapointAggregate {
  /** The last value before or at the start of the interval */
  interpolation?: string;
  /** Same as `interpolation`, since string time series are always stepwise */
  stepInterpolation?: string;
}

/**
 * A state of a state time series.
 */
export interface StateValue {
  numericValue: number;
  /** May be omitted if the state no longer exists in the time series' state set. */
  stringValue?: string;
}

/**
 * Aggregates of one state within an aggregate interval.
 */
export interface StateAggregate extends StateValue {
  /** Number of data points with this state in the interval */
  stateCount?: number;
  /**
   * Number of times the state changed to this value in the interval. Also counts the very first
   * data point, and transitions from a data point with Bad status.
   */
  stateTransitions?: number;
  /**
   * Duration in milliseconds spent in this state in the interval. Carries over from the previous
   * interval, so it may be non-zero even if the state does not occur in this interval.
   */
  stateDuration?: number;
}

/**
 * Aggregates of a state time series.
 * @see https://docs.cognite.com/dev/concepts/resource_types/state_timeseries
 */
export interface StateDatapointAggregate extends CommonDatapointAggregate {
  /** The last state before or at the start of the interval */
  interpolation?: StateValue;
  /** Same as `interpolation`, since state time series are always stepwise */
  stepInterpolation?: StateValue;
  /** One entry per state seen in the interval, with the requested `stateCount`, `stateTransitions` and `stateDuration` */
  stateAggregates?: StateAggregate[];
}

export interface DoubleDatapoint extends DatapointInfo {
  value: number;
  status?: DatapointStatus;
}

export interface StringDatapoint extends DatapointInfo {
  value: string;
  status?: DatapointStatus;
}

/**
 * A data point of a time series with type `state`.
 * @see https://docs.cognite.com/dev/concepts/resource_types/state_timeseries
 */
export interface StateDatapoint extends DatapointInfo {
  /**
   * The numeric value of the state. May be omitted if the data point has Bad status.
   */
  numericValue?: number;
  /**
   * The string value of the state. May be missing if the numeric value is no longer part of
   * the time series' state set, or if the data point has Bad status.
   */
  stringValue?: string;
  /**
   * Never set on state data points. Declared so that `value` can still be read from a
   * `Datapoints` union without first narrowing on `type`.
   */
  // TODO(next-major): Remove so that reading `value` requires narrowing `Datapoints` on `type` first
  value?: undefined;
  status?: DatapointStatus;
}

export interface DatapointWrite {
  timestamp: Timestamp;
  value: number | string;
  status?: DatapointStatusWrite;
  /** Only for time series with type `state`, use `StateDatapointWrite` instead. */
  numericValue?: never;
  /** Only for time series with type `state`, use `StateDatapointWrite` instead. */
  stringValue?: never;
}

/**
 * A data point to insert into a time series with type `state`.
 * Set `numericValue`, `stringValue`, or both (they must refer to the same state in the state set).
 * Both may be omitted only if the data point has Bad status.
 */
export interface StateDatapointWrite {
  timestamp: Timestamp;
  numericValue?: number;
  stringValue?: string;
  status?: DatapointStatusWrite;
  /** Not used for state time series, set `numericValue` and/or `stringValue` instead. */
  value?: never;
}

/** @deprecated Use DatapointWrite instead. Will be removed in next major release. */
export type ExternalDatapoint = DatapointWrite;

// =====================================================
// Data points delete types
// =====================================================

export interface DatapointsDeleteRange {
  /**
   * The timestamp of first datapoint to delete
   */
  inclusiveBegin: Timestamp;
  /**
   * If set, the timestamp of first datapoint after inclusiveBegin to not delete. If not set, only deletes the datapoint at inclusiveBegin.
   */
  exclusiveEnd?: Timestamp;
}

export type DatapointsDeleteRequest =
  | DatapointsDeleteRequestId
  | DatapointsDeleteRequestExternalId
  | DatapointsDeleteRequestInstanceId;

/** @deprecated Addressing time series by internal id is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsDeleteRequestInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface DatapointsDeleteRequestId
  extends DatapointsDeleteRange,
    InternalId {}

/** @deprecated Addressing time series by externalId is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsDeleteRequestInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface DatapointsDeleteRequestExternalId
  extends DatapointsDeleteRange,
    ExternalId {}

export interface DatapointsDeleteRequestInstanceId
  extends DatapointsDeleteRange,
    InstanceId {}

// =====================================================
// Data points response types
// =====================================================

export interface NextCursor {
  nextCursor?: string;
}

export interface DatapointsMetadata extends InternalId {
  /**
   * External id of the timeseries the datapoints belong to.
   */
  externalId?: CogniteExternalId;

  /**
   * Instance id of the timeseries the datapoints belong to in Cognite Data Modeling.
   */
  instanceId?: CogniteInstanceId;

  /**
   * Whether or not the datapoints are string values. `false` for time series with type `state`.
   */
  isString: boolean;
  /**
   * The type of the time series. Use this, rather than `isString`, to tell numeric, string and state datapoints apart.
   */
  // TODO(next-major): Make required per API spec
  type?: TimeSeriesType;
  /**
   * Name of the physical unit of the time series.
   *
   * Note: this is a plain string. It is not the `unit` direct relation to `CogniteUnit` found on
   * `CogniteTimeSeries` instances in Data Modeling.
   */
  unit?: string;
}

/**
 * Aggregates of a numeric time series.
 */
// TODO(next-major): Rename to NumericDatapointAggregates and use this name for AnyDatapointAggregates
export interface DatapointAggregates extends DatapointsMetadata, NextCursor {
  isString: false;
  // TODO(next-major): Make required per API spec
  type?: 'numeric';
  /**
   * Whether the timeseries is a step series or not
   */
  isStep: boolean;
  datapoints: DatapointAggregate[];
  /**
   * The physical unit of the time series (reference to unit catalog). Replaced with target unit if data points were converted.
   */
  unitExternalId?: CogniteExternalId;
}

export interface StringDatapointAggregates
  extends DatapointsMetadata,
    NextCursor {
  isString: true;
  // TODO(next-major): Make required per API spec
  type?: 'string';
  isStep: boolean;
  datapoints: StringDatapointAggregate[];
  unitExternalId?: CogniteExternalId;
}

export interface StateDatapointAggregates
  extends DatapointsMetadata,
    NextCursor {
  isString: false;
  // TODO(next-major): Make required per API spec
  type?: 'state';
  isStep: boolean;
  datapoints: StateDatapointAggregate[];
  unitExternalId?: CogniteExternalId;
}

/**
 * Aggregates of a numeric, string or state time series. Narrow on `type` to tell them apart.
 * The API always returns `type`. It is optional in these types only so that objects built by hand,
 * such as test mocks, keep compiling; such objects without `type` can't be narrowed this way.
 */
// TODO(next-major): Drop the note on optional `type` once it is required
export type AnyDatapointAggregates =
  | DatapointAggregates
  | StringDatapointAggregates
  | StateDatapointAggregates;

/**
 * Raw data points of a numeric, string or state time series. Narrow on `type` to tell them apart.
 * The API always returns `type`. It is optional in these types only so that objects built by hand,
 * such as test mocks, keep compiling; such objects without `type` can't be narrowed this way.
 */
// TODO(next-major): Drop the note on optional `type` once it is required
export type Datapoints = StringDatapoints | DoubleDatapoints | StateDatapoints;

export interface DoubleDatapoints extends DatapointsMetadata, NextCursor {
  isString: false;
  // TODO(next-major): Make required per API spec
  type?: 'numeric';
  /**
   * Whether the timeseries is a step series or not
   */
  isStep?: boolean;
  /**
   * The list of datapoints
   */
  datapoints: DoubleDatapoint[];
  /**
   * The physical unit of the time series (reference to unit catalog). Replaced with target unit if data points were converted.
   */
  unitExternalId?: CogniteExternalId;
}

export interface StringDatapoints extends DatapointsMetadata, NextCursor {
  isString: true;
  // TODO(next-major): Make required per API spec
  type?: 'string';
  /**
   * The list of datapoints
   */
  datapoints: StringDatapoint[];
}

export interface StateDatapoints extends DatapointsMetadata, NextCursor {
  isString: false;
  // TODO(next-major): Make required per API spec
  type?: 'state';
  /**
   * Whether the timeseries is a step series or not
   */
  isStep?: boolean;
  /**
   * The list of datapoints
   */
  datapoints: StateDatapoint[];
}

// =====================================================
// Data points insert types
// =====================================================

export interface DatapointsInsertProperties {
  /**
   * Use `StateDatapointWrite` for time series with type `state`, and `DatapointWrite` otherwise.
   */
  datapoints: (DatapointWrite | StateDatapointWrite)[];
}

/** @deprecated Use DatapointsInsertProperties instead. Will be removed in next major release. */
export type ExternalDatapoints = DatapointsInsertProperties;

/** @deprecated Addressing time series by externalId is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsInsertByInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface DatapointsInsertByExternalId
  extends DatapointsInsertProperties,
    ExternalId {}

/** @deprecated Addressing time series by externalId is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsInsertByInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export type ExternalDatapointExternalId = DatapointsInsertByExternalId;

export interface DatapointsInsertByInstanceId
  extends DatapointsInsertProperties,
    InstanceId {}

/** @deprecated Use DatapointsInsertByInstanceId instead. Will be removed in next major release. */
export type ExternalDatapointInstanceId = DatapointsInsertByInstanceId;

/** @deprecated Addressing time series by internal id is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsInsertByInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface DatapointsInsertById
  extends DatapointsInsertProperties,
    InternalId {}

/** @deprecated Addressing time series by internal id is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsInsertByInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export type ExternalDatapointId = DatapointsInsertById;

export type DatapointsInsertItem =
  | DatapointsInsertById
  | DatapointsInsertByExternalId
  | DatapointsInsertByInstanceId;

/** @deprecated Use DatapointsInsertItem instead. Will be removed in next major release. */
export type ExternalDatapointsQuery = DatapointsInsertItem;

// =====================================================
// Data points query types
// =====================================================

export interface DatapointsMultiQuery extends DatapointsMultiQueryBase {
  items: DatapointsQuery[];
}

/**
 * A {@link DatapointsMultiQuery} that sets no aggregates, at the top level or on any item,
 * so it returns raw data points. It sets no `fill` either, since gap filling needs aggregates.
 */
export interface RawDatapointsMultiQuery extends DatapointsMultiQuery {
  aggregates?: undefined;
  items: (DatapointsQuery & { aggregates?: undefined; fill?: undefined })[];
}

/**
 * At least one aggregate. An empty list returns raw data points. Use this type for an aggregate
 * list built at runtime, so `retrieve` can type its result as aggregates only.
 */
export type NonEmptyAggregates = [Aggregate, ...Aggregate[]];

/**
 * A {@link DatapointsMultiQuery} where every item gets aggregates, either from the top level or
 * from the item itself, so it returns aggregates only.
 */
export type AggregateDatapointsMultiQuery =
  | (DatapointsMultiQuery & {
      aggregates: NonEmptyAggregates;
      items: (DatapointsQuery & { aggregates?: NonEmptyAggregates })[];
    })
  | (DatapointsMultiQuery & {
      items: (DatapointsQuery & { aggregates: NonEmptyAggregates })[];
    });

/**
 * @deprecated Use DatapointsMultiQuery with `granularity: '1mo'` instead. Will be removed in next major release.
 */
export interface DatapointsMonthlyGranularityMultiQuery
  extends Omit<DatapointsMultiQueryBase, 'granularity'> {
  items: DatapointsQuery[];
}

export interface DatapointsMultiQueryBase extends Limit, IgnoreUnknownIds {
  /**
   * Get datapoints after this time. Format is N[timeunit]-ago where timeunit is w,d,h,m,s. Example: '2d-ago' will get everything that is up to 2 days old. Can also send in a Date object. Note that when using aggregates, the start time will be rounded down to a whole granularity unit (in UTC timezone). For granularity 2d it will be rounded to 0:00 AM on the same day, for 3h it will be rounded to the start of the hour, etc.
   */
  start?: string | Timestamp;
  /**
   * Get datapoints up to this time. Same format as for start. Note that when using aggregates, the end will be rounded up such that the last aggregate represents a full aggregation interval containing the original end, where the interval is the granularity unit times the granularity multiplier. For granularity 2d, the aggregation interval is 2 days, if end was originally 3 days after the start, it will be rounded to 4 days after the start.
   */
  end?: string | Timestamp;
  /**
   * The aggregates to be returned. This value overrides top-level default aggregates list when set. Specify all aggregates to be retrieved here. Specify empty array if this sub-query needs to return datapoints without aggregation.
   */
  aggregates?: Aggregate[];
  /**
   * The time granularity size and unit to aggregate over.
   */
  granularity?: string;
  /**
   * Whether to include the last datapoint before the requested time period,and the first one after the requested period. This can be useful for interpolating data. Not available for aggregates.
   */
  includeOutsidePoints?: boolean;
  /**
    * Defaul "UTC" For aggregates of granularity 'hour' and longer, which time zone should we align to. Align to the start of the hour, start of the day or start of the month. For time zones of type Region/Location, the aggregate duration can vary, typically due to daylight saving time. For time zones of type UTC+/-HH:MM, use increments of 15 minutes.
Note: Time zones with minute offsets (e.g. UTC+05:30 or Asia/Kolkata) may take longer to execute. Historical time zones, with offsets not multiples of 15 minutes, are not supported.
   */
  timeZone?: string;
}

export type DatapointsQuery =
  | DatapointsQueryId
  | DatapointsQueryExternalId
  | DatapointsQueryInstanceId;

/** @deprecated Addressing time series by externalId is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsQueryInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface DatapointsQueryExternalId
  extends DatapointsQueryProperties,
    ExternalId {}

/** @deprecated Addressing time series by internal id is deprecated 2026-10-15 and retired 2027-12-31, use DatapointsQueryInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface DatapointsQueryId
  extends DatapointsQueryProperties,
    InternalId {}

export interface DatapointsQueryInstanceId
  extends DatapointsQueryProperties,
    InstanceId {}

export interface DatapointsQueryProperties extends Limit, Cursor {
  /**
   * Get datapoints after this time. Format is N[timeunit]-ago where timeunit is w,d,h,m,s. Example: '2d-ago' will get everything that is up to 2 days old. Can also send in Date object. Note that when using aggregates, the start time will be rounded down to a whole granularity unit (in UTC timezone). For granularity 2d it will be rounded to 0:00 AM on the same day, for 3h it will be rounded to the start of the hour, etc.
   */
  start?: string | Timestamp;
  /**
   * Get datapoints up to this time. Same format as for start. Note that when using aggregates, the end will be rounded up such that the last aggregate represents a full aggregation interval containing the original end, where the interval is the granularity unit times the granularity multiplier. For granularity 2d, the aggregation interval is 2 days, if end was originally 3 days after the start, it will be rounded to 4 days after the start.
   */
  end?: string | Timestamp;
  /**
   * The aggregates to be returned.  Use default if null. An empty string must be sent to get raw data if the default is a set of aggregates.
   */
  aggregates?: Aggregate[];
  /**
   * The granularity size and granularity of the aggregates (2h)
   */
  granularity?: string;
  /**
   * Whether to include the last datapoint before the requested time period,and the first one after the requested period. This can be useful for interpolating data. Not available for aggregates.
   */
  includeOutsidePoints?: boolean;
  /**
   * The unit externalId of the data points returned.
   * If the time series does not have a unitExternalId that
   * can be converted to the targetUnit,
   * an error will be returned. Cannot be used with targetUnitSystem.
   */
  targetUnit?: CogniteExternalId;
  /**
   * The unit system of the data points returned. Cannot be used with targetUnit.
   */
  targetUnitSystem?: CogniteExternalId;
  /**
   * Default: "UTC" Which time zone to align aggregates to. Omit to use top-level value.
   */
  timeZone?: string;
  /**
   * Include status codes in the response. Good (code 0) status codes are always omitted.
   * @default false
   */
  includeStatus?: boolean;
  /**
   * Treat data points with Bad status codes as if they do not exist.
   * Set to false to include bad data points.
   * @default true
   */
  ignoreBadDataPoints?: boolean;
  /**
   * Treat data points with Uncertain status codes as Bad.
   * @default true
   */
  treatUncertainAsBad?: boolean;
  /**
   * Fill gaps in aggregates. Only valid for aggregate queries. Omit to leave out intervals
   * without data points (the default).
   * @see https://docs.cognite.com/dev/concepts/aggregation/gap_filling
   */
  fill?: DatapointsFill;
}

/**
 * Gap filling for aggregate queries.
 * @see https://docs.cognite.com/dev/concepts/aggregation/gap_filling
 */
export interface DatapointsFill {
  /**
   * The longest gap between two data points that is still treated as continuous, in the same
   * format as `granularity` but without month units (e.g. '15s', '30m', '6h', '1d').
   * Must be at least the granularity.
   */
  limit: string;
}

// =====================================================
// Latest data point types
// =====================================================

export type LatestDataBeforeRequest =
  | LatestDataBeforeRequestId
  | LatestDataBeforeRequestExternalId
  | LatestDataBeforeRequestInstanceId;

/** @deprecated Addressing time series by internal id is deprecated 2026-10-15 and retired 2027-12-31, use LatestDataBeforeRequestInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface LatestDataBeforeRequestId
  extends LatestDataPropertyFilter,
    InternalId {}

/** @deprecated Addressing time series by externalId is deprecated 2026-10-15 and retired 2027-12-31, use LatestDataBeforeRequestInstanceId instead. Will be removed in next major release. See https://github.com/cognitedata/cognite-sdk-js/blob/master/guides/DEPRECATIONS.md#datapoints-identify-time-series-by-instanceid. */
export interface LatestDataBeforeRequestExternalId
  extends LatestDataPropertyFilter,
    ExternalId {}

export interface LatestDataBeforeRequestInstanceId
  extends LatestDataPropertyFilter,
    InstanceId {}

export interface LatestDataPropertyFilter {
  /**
   * Get first datapoint before this time. Format is N[timeunit]-ago where timeunit is w,d,h,m,s. Example: '2d-ago' will get everything that is up to 2 days old. Can also send time as a Date object or number of milliseconds since epoch.
   */
  before?: string | Date | number;
  /**
   * The unit externalId of the data points returned. If the time series does not have a
   * unitExternalId that can be converted to the targetUnit, an error will be returned.
   * Cannot be used with targetUnitSystem.
   */
  targetUnit?: string;
  /**
   * The unit system of the data points returned. Cannot be used with targetUnit.
   */
  targetUnitSystem?: string;
  /**
   * Include status codes in the response. Good (code 0) status codes are always omitted.
   * @default false
   */
  includeStatus?: boolean;
  /**
   * Treat data points with Bad status codes as if they do not exist.
   * Set to false to include bad data points.
   * @default true
   */
  ignoreBadDataPoints?: boolean;
  /**
   * Treat data points with Uncertain status codes as Bad.
   * @default true
   */
  treatUncertainAsBad?: boolean;
}

// =====================================================
// Deprecated re-exports from other modules
// =====================================================

/** @deprecated Use IgnoreUnknownIds directly. Will be removed in next major release. */
export type LatestDataParams = IgnoreUnknownIds;
