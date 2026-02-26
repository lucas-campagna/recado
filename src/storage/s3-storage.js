const fs = require('fs').promises;
const path = require('path');
const {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
} = require('@aws-sdk/client-s3');

class S3Storage {
  constructor(config) {
    this.localPath = process.env.LOCAL_AUTH_PATH;
    this.bucketName = config.bucketName;

    if (!this.localPath) {
      this.s3Client = new S3Client({
        region: config.region,
        credentials: config.credentials,
      });
    }
  }

  async get(key) {
    if (this.localPath) {
      return this._getLocal(key);
    }
    return this._getS3(key);
  }

  async put(key, data, options = {}) {
    if (this.localPath) {
      return this._putLocal(key, data, options);
    }
    return this._putS3(key, data, options);
  }

  async delete(key) {
    if (this.localPath) {
      return this._deleteLocal(key);
    }
    return this._deleteS3(key);
  }

  async list(prefix) {
    if (this.localPath) {
      return this._listLocal(prefix);
    }
    return this._listS3(prefix);
  }

  async exists(key) {
    if (this.localPath) {
      return this._existsLocal(key);
    }
    return this._existsS3(key);
  }

  async _getLocal(key) {
    const filePath = path.join(this.localPath, key);
    try {
      const data = await fs.readFile(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  async _putLocal(key, data, options = {}) {
    const filePath = path.join(this.localPath, key);
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    const content = typeof data === 'string' ? data : JSON.stringify(data);
    await fs.writeFile(filePath, content);
  }

  async _deleteLocal(key) {
    const filePath = path.join(this.localPath, key);
    try {
      await fs.unlink(filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  async _listLocal(prefix) {
    const prefixPath = path.join(this.localPath, prefix);
    try {
      const entries = await fs.readdir(prefixPath, { withFileTypes: true });
      const keys = [];
      for (const entry of entries) {
        if (entry.isFile()) {
          keys.push(path.join(prefix, entry.name));
        }
      }
      return keys;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  async _existsLocal(key) {
    const filePath = path.join(this.localPath, key);
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async _getS3(key) {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });
      const response = await this.s3Client.send(command);
      const bodyString = await response.Body.transformToString();
      return JSON.parse(bodyString);
    } catch (error) {
      if (error.name === 'NoSuchKey') {
        return null;
      }
      throw error;
    }
  }

  async _putS3(key, data, options = {}) {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: typeof data === 'string' ? data : JSON.stringify(data),
      ContentType: options.contentType || 'application/json',
    });
    await this.s3Client.send(command);
  }

  async _deleteS3(key) {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });
    await this.s3Client.send(command);
  }

  async _listS3(prefix) {
    const command = new ListObjectsV2Command({
      Bucket: this.bucketName,
      Prefix: prefix,
    });
    const response = await this.s3Client.send(command);
    if (!response.Contents) {
      return [];
    }
    return response.Contents.map((item) => item.Key);
  }

  async _existsS3(key) {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });
      await this.s3Client.send(command);
      return true;
    } catch (error) {
      if (error.name === 'NotFound' || error.name === 'NoSuchKey') {
        return false;
      }
      throw error;
    }
  }
}

module.exports = S3Storage;
