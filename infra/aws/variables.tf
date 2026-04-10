variable "project_name" {
  type        = string
  description = "Project name prefix"
  default     = "recado"
}

variable "aws_region" {
  type        = string
  description = "AWS region"
  default     = "us-east-1"
}

variable "session_bucket_name" {
  type        = string
  description = "S3 bucket name for WhatsApp sessions"
}

variable "lambda_image_uri" {
  type        = string
  description = "Container image URI for lambda"
}

variable "lambda_timeout_seconds" {
  type        = number
  description = "Lambda timeout in seconds"
  default     = 900
}

variable "lambda_memory_mb" {
  type        = number
  description = "Lambda memory in MB"
  default     = 2048
}

variable "max_clients" {
  type        = number
  description = "Max clients in parallel"
  default     = 2
}

variable "chrome_executable_path" {
  type        = string
  description = "Chrome executable path inside image"
  default     = "/usr/bin/google-chrome"
}
