import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "./config/env";

export const aws_s3 = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY,
    secretAccessKey: env.AWS_SECRET_KEY,
  }
})

export const publicUrl = (key: string) =>
  `https://${env.S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com/${key}`

export const putObject = (key: string, body: Uint8Array, contentType: string) =>
  aws_s3.send(new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
    // every upload gets a new key, so browsers can cache it for a long time
    CacheControl: "public, max-age=31536000, immutable",
  }))

export const deleteObject = (key: string) =>
  aws_s3.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }))