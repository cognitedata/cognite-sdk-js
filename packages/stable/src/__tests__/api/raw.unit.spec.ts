// Copyright 2020 Cognite AS

import nock from 'nock';
import { beforeAll, describe, expect, test } from 'vitest';
import type CogniteClient from '../../cogniteClient';
import { mockBaseUrl, setupMockableClient } from '../testUtils';

describe('raw unit tests', () => {
  let client: CogniteClient;

  beforeAll(async () => {
    client = setupMockableClient();
    nock.cleanAll();
  });

  test('list rows with query params', async () => {
    nock(mockBaseUrl)
      .get(/\/raw\/dbs\/1\/tables\/2\/rows/)
      .query({ limit: 1 })
      .reply(200, {});
    const result = await client.raw.listRows('1', '2', { limit: 1 });
    expect(result).toEqual({});
  });

  test('list databases parses createdTime to Date', async () => {
    nock(mockBaseUrl)
      .get(/\/raw\/dbs$/)
      .reply(200, { items: [{ name: 'db', createdTime: 1700000000000 }] });
    const { items } = await client.raw.listDatabases();
    expect(items[0].createdTime).toBeInstanceOf(Date);
    expect(items[0].createdTime.getTime()).toBe(1700000000000);
  });

  test('create databases parses createdTime to Date', async () => {
    nock(mockBaseUrl)
      .post(/\/raw\/dbs$/)
      .reply(201, { items: [{ name: 'db', createdTime: 1700000000000 }] });
    const [database] = await client.raw.createDatabases([{ name: 'db' }]);
    expect(database.createdTime).toBeInstanceOf(Date);
    expect(database.createdTime.getTime()).toBe(1700000000000);
  });

  test('list tables parses createdTime to Date', async () => {
    nock(mockBaseUrl)
      .get(/\/raw\/dbs\/1\/tables$/)
      .reply(200, { items: [{ name: 'table', createdTime: 1700000000000 }] });
    const { items } = await client.raw.listTables('1');
    expect(items[0].createdTime).toBeInstanceOf(Date);
    expect(items[0].createdTime.getTime()).toBe(1700000000000);
  });

  test('create tables parses createdTime to Date', async () => {
    nock(mockBaseUrl)
      .post(/\/raw\/dbs\/1\/tables/)
      .query({ ensureParent: false })
      .reply(201, { items: [{ name: 'table', createdTime: 1700000000000 }] });
    const [table] = await client.raw.createTables('1', [{ name: 'table' }]);
    expect(table.createdTime).toBeInstanceOf(Date);
    expect(table.createdTime.getTime()).toBe(1700000000000);
  });

  test('list rows with no undefined params', async () => {
    nock(mockBaseUrl)
      .get(/\/raw\/dbs\/1\/tables\/2\/rows/)
      .reply(200, {});
    const result = await client.raw.listRows('1', '2', { limit: undefined });
    expect(result).toEqual({});
  });
});
