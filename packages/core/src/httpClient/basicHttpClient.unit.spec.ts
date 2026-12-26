// Copyright 2020 Cognite AS

import { gzipSync } from 'node:zlib';
import { Response } from 'cross-fetch';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import nock from 'nock';
import { BasicHttpClient, HttpResponseType } from './basicHttpClient';
import { HttpError } from './httpError';

describe('BasicHttpClient', () => {
  const baseUrl = 'https://example.com';
  const header = { name: 'x-some-header', value: 'some-value' };
  let client: BasicHttpClient;
  beforeEach(() => {
    client = new BasicHttpClient(baseUrl);
    nock.cleanAll();
  });

  describe('setDefaultHeader', () => {
    test('should set default header', async () => {
      client.setDefaultHeader(header.name, header.value);
      nock(baseUrl, { reqheaders: { [header.name]: header.value } })
        .post('/')
        .reply(200, {});
      await client.post('/');
      expect(client.getDefaultHeaders()).toMatchObject({
        [header.name]: header.value,
      });
    });

    test('override default header', async () => {
      client.setDefaultHeader(header.name, 'another-value');
      client.setDefaultHeader(header.name, header.value);
      nock(baseUrl, { reqheaders: { [header.name]: header.value } })
        .post('/')
        .reply(200, {});
      await client.post('/');
      expect(client.getDefaultHeaders()).toMatchObject({
        [header.name]: header.value,
      });
    });
  });

  describe('get', () => {
    test('use correct base url', async () => {
      nock(baseUrl).get('/').reply(200, {});
      await client.get('');
    });

    test('use correct path', async () => {
      const path = '/abc/def';
      nock(baseUrl).get(path).reply(200, {});
      await client.get(path);
    });

    test('handle json response', async () => {
      nock(baseUrl).get('/').reply(200, { a: 42 });
      const response = await client.get('/');
      expect(response.data).toEqual({ a: 42 });
    });

    test('handle text response', async () => {
      nock(baseUrl).get('/').reply(200, 'hello');
      const response = await client.get<string>('/', {
        responseType: HttpResponseType.Text,
      });
      expect(response.data).toBe('hello');
    });

    test('handle arraybuffer response', async () => {
      const buffer = new ArrayBuffer(42);
      nock(baseUrl).get('/').reply(200, buffer);
      const response = await client.get<string>('/', {
        responseType: HttpResponseType.ArrayBuffer,
      });
      expect(response.data).toEqual(buffer);
    });

    test('handle json errors and fallback to text response', async () => {
      nock(baseUrl).get('/').reply(200, '');
      const response = await client.get('/');
      expect(response.data).toEqual('');
    });

    test('handle plain text fallback when json parsing fails', async () => {
      nock(baseUrl).get('/').reply(200, 'plain text');
      const response = await client.get('/');
      expect(response.data).toEqual('plain text');
    });

    test('parse json without cloning response stream', async () => {
      const cloneSpy = vi.spyOn(Response.prototype, 'clone');
      const payload = { items: [{ id: 1 }, { id: 2 }] };
      const gzipped = gzipSync(JSON.stringify(payload));
      nock(baseUrl).get('/').reply(200, gzipped, {
        'Content-Encoding': 'gzip',
        'Transfer-Encoding': 'chunked',
      });
      try {
        const response = await client.get('/');
        expect(response.data).toEqual(payload);
        expect(cloneSpy).not.toHaveBeenCalled();
      } finally {
        cloneSpy.mockRestore();
      }
    });

    test('preserve falsy json values instead of falling back to text', async () => {
      nock(baseUrl).get('/false').reply(200, 'false');
      nock(baseUrl).get('/zero').reply(200, '0');
      nock(baseUrl).get('/null').reply(200, 'null');

      expect((await client.get('/false')).data).toBe(false);
      expect((await client.get('/zero')).data).toBe(0);
      expect((await client.get('/null')).data).toBeNull();
    });

    test('handle query params', async () => {
      nock(baseUrl).get('/').query({ assetId: 123 }).reply(200, {});
      await client.get('/', { params: { assetId: 123 } });
    });

    test('custom headers', async () => {
      nock(baseUrl, { reqheaders: { [header.name]: header.value } })
        .get('/')
        .reply(200, {});
      await client.get('/', { headers: { [header.name]: header.value } });
    });

    test('override headers', async () => {
      client.setDefaultHeader(header.name, 'another-value');
      nock(baseUrl, { reqheaders: { [header.name]: header.value } })
        .get('/')
        .reply(200, {});
      await client.get('/', { headers: { [header.name]: header.value } });
    });

    test('override base url in a single request', async () => {
      nock('https://another-domain').get('/abc').reply(200, {});
      await client.get('https://another-domain/abc');
    });

    test('throw on error status code', async () => {
      nock(baseUrl)
        .get('/')
        .reply(500, {
          error: { code: 500, message: 'Internal server error' },
        });
      await expect(client.get('/')).rejects.toThrowErrorMatchingInlineSnapshot(
        '[Error: Request failed | status code: 500]'
      );
    });

    test('expose status code in throwed error', async () => {
      nock(baseUrl).get('/').reply(500, {});
      expect.assertions(1);
      try {
        await client.get('/');
      } catch (err) {
        if (!(err instanceof HttpError)) {
          throw err;
        }
        expect(err.status).toBe(500);
      }
    });

    test('expose headers in throwed error', async () => {
      nock(baseUrl)
        .get('/')
        .reply(500, {}, { [header.name]: header.value });
      expect.assertions(1);
      try {
        await client.get('/');
      } catch (err) {
        if (!(err instanceof HttpError)) {
          throw err;
        }
        expect(err.headers[header.name]).toBe(header.value);
      }
    });

    test('expose body in throwed error', async () => {
      nock(baseUrl).get('/').reply(500, { a: 42 });
      expect.assertions(1);
      try {
        await client.get('/');
      } catch (err) {
        if (!(err instanceof HttpError)) {
          throw err;
        }
        expect(err.data).toEqual({ a: 42 });
      }
    });

    test('throw on request error', async () => {
      nock(baseUrl).get('/').replyWithError('Unknown error');
      await expect(client.get('/')).rejects.toThrowError();
    });
  });

  describe('post', () => {
    test('send request body', async () => {
      nock(baseUrl).post('/', { a: 42 }).reply(200, {});
      await client.post('/', { data: { a: 42 } });
    });

    test('set correct content-type for json', async () => {
      nock(baseUrl, { reqheaders: { 'content-type': 'application/json' } })
        .post('/', {})
        .reply(200, {});
      await client.post('/', { data: {} });
    });
  });

  describe('baseUrl', () => {
    test('should handle baseUrl with path', async () => {
      const customClient = new BasicHttpClient('https://example.com/some/path');
      nock('https://example.com/some/path').get('/abc').reply(200, {});
      await customClient.get('/abc');
    });
  });

  describe('resolveUrl', () => {
    test('should remove path trailing slashes', async () => {
      // @ts-ignore
      const path = BasicHttpClient.resolveUrl('', '/test///');
      expect(path).toEqual('/test');
    });
    test('should add uri slash prefix', async () => {
      // @ts-ignore
      const path = BasicHttpClient.resolveUrl('', 'test');
      expect(path).toEqual('/test');
    });
    test('should support multiple segments', async () => {
      // @ts-ignore
      const path = BasicHttpClient.resolveUrl('', 'test/te/st///');
      expect(path).toEqual('/test/te/st');
    });
    test('should do nothing with valid uri', async () => {
      // @ts-ignore
      const path = BasicHttpClient.resolveUrl('', '/test');
      expect(path).toEqual('/test');
    });
  });
});
