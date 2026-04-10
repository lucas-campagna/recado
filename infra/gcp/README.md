# GCP Infra

Terraform scaffolding for deploying Recado to Cloud Functions Gen2.

## Expected Inputs

- `project_id`
- `session_bucket_name`
- `source_bucket`
- `source_object`

Optional vars are declared in `variables.tf`.

## Usage

```bash
terraform init
terraform plan \
  -var="project_id=your-project" \
  -var="session_bucket_name=your-sessions-bucket" \
  -var="source_bucket=your-source-bucket" \
  -var="source_object=function.zip"
terraform apply \
  -var="project_id=your-project" \
  -var="session_bucket_name=your-sessions-bucket" \
  -var="source_bucket=your-source-bucket" \
  -var="source_object=function.zip"
```
