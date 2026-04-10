# AWS Infra

Terraform scaffolding for deploying Recado to AWS Lambda.

## Expected Inputs

- `session_bucket_name`
- `lambda_image_uri`

Optional vars are declared in `variables.tf`.

## Usage

```bash
terraform init
terraform plan -var="session_bucket_name=your-bucket" -var="lambda_image_uri=your-image-uri"
terraform apply -var="session_bucket_name=your-bucket" -var="lambda_image_uri=your-image-uri"
```
