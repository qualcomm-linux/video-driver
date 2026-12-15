# S3 Direct URLs Migration

## Overview
The workflow has been migrated from using **presigned URLs** (time-limited, AWS-signed) to **direct S3 URLs** (permanent, public access).

## Changes Made

### 1. AWS S3 Helper Action (`.github/actions/aws_s3_helper/action.yml`)
- **Removed**: `aws s3 presign` command that generated temporary, signed URLs
- **Added**: Direct URL construction: `https://{S3_BUCKET}.s3.amazonaws.com/{object_key}`
- **Updated output**: Changed from `presigned_url` to `direct_url`
- **Updated manifest**: Changed from `presigned_urls.json` to `direct_urls.json`

**Key change:**
```bash
# Before
presigned_url="$(aws s3 presign s3://$S3_BUCKET/$object_key --expires-in 259200)"

# After
direct_url="https://${S3_BUCKET}.s3.amazonaws.com/${object_key}"
```

### 2. Main Build Workflow (`.github/workflows/sync-and-build.yml`)
- Updated artifact upload step to reference `direct_urls.json`
- Changed artifact name from `presigned-urls-{machine}` to `direct-urls-{machine}`

### 3. Test Workflow (`.github/workflows/test.yml`)
- Updated all references from `presigned_urls.json` to `direct_urls.json`
- Updated verification step to check for `direct_urls.json`
- Updated lava_job_render action parameter from `presigned_urls_file` to `direct_urls_file`

### 4. LAVA Job Render Action (`.github/actions/lava_job_render/action.yml`)
- Updated input parameter from `presigned_urls_file` to `direct_urls_file`
- Updated environment variable from `PRESIGNED_FILE` to `DIRECT_FILE`
- Updated error messages and output descriptions

## S3 Bucket Configuration Requirements

To use direct S3 URLs instead of presigned URLs, the S3 bucket must be configured to allow public read access:

### Option 1: Bucket Policy (Recommended for CI/CD artifacts)
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::qli-prd-video-gh-artifacts/*"
    }
  ]
}
```

### Option 2: Block Public Access Settings
Ensure the following are **disabled** in the bucket's Block Public Access settings:
- Block public ACLs
- Ignore public ACLs
- Block public bucket policies
- Restrict public bucket policies

Then set the object ACL to `public-read` during upload (can be configured via AWS CLI or boto3).

## URL Format
Direct URLs now follow this format:
```
https://{bucket-name}.s3.amazonaws.com/{object-key}
```

Example:
```
https://qli-prd-video-gh-artifacts.s3.amazonaws.com/qualcomm-linux/video-driver/12345-1/qcs9100-ride-sx/qcs9100-ride-sx_build.tar.gz
```

## Benefits
✅ **No expiration** - URLs don't expire after a fixed time period
✅ **Simpler management** - No need to generate presigned URLs for each request
✅ **Better transparency** - Direct S3 URLs are more visible and traceable
✅ **Reduced AWS API calls** - No `s3 presign` calls needed

## Limitations
⚠️ **Public access required** - Objects must be publicly accessible
⚠️ **No expiration control** - URLs remain valid indefinitely (unless object is deleted)
⚠️ **Security consideration** - Ensure sensitive data is not stored with public access

## Verification
To verify the migration is complete:
1. Check that `direct_urls.json` is generated instead of `presigned_urls.json`
2. Verify URLs follow the pattern: `https://{bucket}.s3.amazonaws.com/{key}`
3. Confirm that LAVA job definitions use direct URLs in deployment sections
4. Test that URLs are accessible without authentication

## Rollback
To revert to presigned URLs, reverse the changes in:
1. `.github/actions/aws_s3_helper/action.yml`
2. `.github/workflows/sync-and-build.yml`
3. `.github/workflows/test.yml`
4. `.github/actions/lava_job_render/action.yml`
