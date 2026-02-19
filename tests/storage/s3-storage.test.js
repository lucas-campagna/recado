const mockSend = jest.fn();
const mockS3Client = {
  send: mockSend,
};

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn(() => mockS3Client),
  GetObjectCommand: jest.fn((params) => ({ params })),
  PutObjectCommand: jest.fn((params) => ({ params })),
  DeleteObjectCommand: jest.fn((params) => ({ params })),
  ListObjectsV2Command: jest.fn((params) => ({ params })),
  HeadObjectCommand: jest.fn((params) => ({ params })),
}));

const { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const S3Storage = require('../../src/storage/s3-storage');

describe('S3Storage', () => {
  let storage;

  beforeEach(() => {
    jest.clearAllMocks();
    storage = new S3Storage({
      bucketName: 'test-bucket',
      region: 'us-east-1',
      credentials: {
        accessKeyId: 'test-key',
        secretAccessKey: 'test-secret',
      },
    });
  });

  describe('constructor', () => {
    it('should create S3Client with correct config', () => {
      expect(S3Client).toHaveBeenCalledWith({
        region: 'us-east-1',
        credentials: {
          accessKeyId: 'test-key',
          secretAccessKey: 'test-secret',
        },
      });
    });

    it('should set bucket name', () => {
      expect(storage.bucketName).toBe('test-bucket');
    });
  });

  describe('get', () => {
    it('should return parsed JSON when object exists', async () => {
      const data = { foo: 'bar' };
      mockSend.mockResolvedValueOnce({
        Body: {
          transformToString: jest.fn().mockResolvedValueOnce(JSON.stringify(data)),
        },
      });

      const result = await storage.get('path/to/file.json');
      expect(result).toEqual(data);
      expect(GetObjectCommand).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: 'path/to/file.json',
      });
    });

    it('should return null when object does not exist', async () => {
      const error = new Error('Not Found');
      error.name = 'NoSuchKey';
      mockSend.mockRejectedValueOnce(error);

      const result = await storage.get('nonexistent/file.json');
      expect(result).toBeNull();
    });

    it('should throw error for other errors', async () => {
      mockSend.mockRejectedValueOnce(new Error('Access Denied'));

      await expect(storage.get('protected/file.json')).rejects.toThrow('Access Denied');
    });
  });

  describe('put', () => {
    it('should store JSON data', async () => {
      mockSend.mockResolvedValueOnce({});

      await storage.put('path/to/file.json', { foo: 'bar' });

      expect(PutObjectCommand).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: 'path/to/file.json',
        Body: JSON.stringify({ foo: 'bar' }),
        ContentType: 'application/json',
      });
    });

    it('should handle non-JSON data', async () => {
      mockSend.mockResolvedValueOnce({});

      await storage.put('path/to/file.txt', 'plain text', { contentType: 'text/plain' });

      expect(PutObjectCommand).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: 'path/to/file.txt',
        Body: 'plain text',
        ContentType: 'text/plain',
      });
    });
  });

  describe('delete', () => {
    it('should delete object', async () => {
      mockSend.mockResolvedValueOnce({});

      await storage.delete('path/to/file.json');

      expect(DeleteObjectCommand).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: 'path/to/file.json',
      });
    });
  });

  describe('list', () => {
    it('should return list of keys', async () => {
      mockSend.mockResolvedValueOnce({
        Contents: [
          { Key: 'path/to/file1.json' },
          { Key: 'path/to/file2.json' },
        ],
      });

      const result = await storage.list('path/to/');
      expect(result).toEqual(['path/to/file1.json', 'path/to/file2.json']);
    });

    it('should return empty array when no objects', async () => {
      mockSend.mockResolvedValueOnce({});

      const result = await storage.list('empty/');
      expect(result).toEqual([]);
    });
  });

  describe('exists', () => {
    it('should return true when object exists', async () => {
      mockSend.mockResolvedValueOnce({ ContentLength: 100 });

      const result = await storage.exists('path/to/file.json');
      expect(result).toBe(true);
    });

    it('should return false when object does not exist', async () => {
      const error = new Error('Not Found');
      error.name = 'NoSuchKey';
      mockSend.mockRejectedValueOnce(error);

      const result = await storage.exists('nonexistent/file.json');
      expect(result).toBe(false);
    });
  });
});
